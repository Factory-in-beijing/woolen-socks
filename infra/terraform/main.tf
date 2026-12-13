# Minimal infra (Ops: "Terraform (minimal): Cloud Run, Tasks, Scheduler, IAM"). Firestore rules/indexes go through the Firebase CLI.
resource "google_project_service" "apis" {
  for_each = toset([
    "run.googleapis.com",
    "cloudtasks.googleapis.com",
    "cloudscheduler.googleapis.com",
    "secretmanager.googleapis.com",
    "artifactregistry.googleapis.com",
    "firestore.googleapis.com",
    "identitytoolkit.googleapis.com",
  ])
  service            = each.value
  disable_on_destroy = false
}

resource "google_artifact_registry_repository" "images" {
  repository_id = "drivenet"
  format        = "DOCKER"
  location      = var.region
  depends_on    = [google_project_service.apis]
}

# Native-mode Firestore. Rules and indexes are deployed with the Firebase CLI, not Terraform.
# If the console already created "(default)", run: terraform import google_firestore_database.default "(default)"
resource "google_firestore_database" "default" {
  name                              = "(default)"
  location_id                       = var.firestore_location
  type                              = "FIRESTORE_NATIVE"
  point_in_time_recovery_enablement = "POINT_IN_TIME_RECOVERY_ENABLED" # backups/PITR on (Firestore block)
  deletion_policy                   = "ABANDON"
  delete_protection_state           = "DELETE_PROTECTION_ENABLED" # nobody deletes student data by accident
  depends_on                        = [google_project_service.apis]
}

# Runtime identity of the API: least privilege (principle 15). Secret access is granted per secret when secrets are created.
resource "google_service_account" "api" {
  account_id   = "drivenet-api"
  display_name = "DriveNet API (Cloud Run)"
}

resource "google_project_iam_member" "api_roles" {
  # firebaseauth.admin: the API creates accounts and sets passwords (sign-up, password reset).
  for_each = toset([
    "roles/datastore.user",
    "roles/cloudtasks.enqueuer",
    "roles/logging.logWriter",
    "roles/firebaseauth.admin",
  ])
  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.api.email}"
}

# Key that protects one-time SMS codes (principle 15). Terraform creates the empty secret only, so the value never
# reaches Terraform state: add it once with gcloud before the first full apply (docs/setup-firebase.md).
resource "google_secret_manager_secret" "otp" {
  secret_id = "drivenet-otp-secret"
  replication {
    auto {}
  }
  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_iam_member" "api_reads_otp" {
  secret_id = google_secret_manager_secret.otp.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.api.email}"
}

# Background jobs (principle 8): a job is a Firestore record + a task here; handlers live at /internal/jobs.
resource "google_cloud_tasks_queue" "jobs" {
  name     = "jobs"
  location = var.region
  retry_config {
    max_attempts  = 8
    min_backoff   = "5s"
    max_backoff   = "600s"
    max_doublings = 5
  }
  depends_on = [google_project_service.apis]
}

data "google_project" "this" {}

locals {
  # Cloud Run's deterministic URL; also the OIDC audience for /internal/jobs.
  api_url = "https://drivenet-api-${data.google_project.this.number}.${var.region}.run.app"
}

# Identity that Cloud Tasks and Cloud Scheduler present when calling /internal/jobs (verified in the service).
resource "google_service_account" "invoker" {
  account_id   = "drivenet-invoker"
  display_name = "DriveNet job invoker (Tasks/Scheduler)"
}

# The API creates tasks that run "as" the invoker, so it needs actAs on it (and nothing broader).
resource "google_service_account_iam_member" "api_acts_as_invoker" {
  service_account_id = google_service_account.invoker.name
  role               = "roles/iam.serviceAccountUser"
  member             = "serviceAccount:${google_service_account.api.email}"
}

resource "google_cloud_run_v2_service" "api" {
  name     = "drivenet-api"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.api.email
    scaling {
      min_instance_count = var.min_instances
      max_instance_count = var.max_instances
    }
    containers {
      image = var.api_image
      env {
        name  = "SERVICE_URL"
        value = local.api_url
      }
      env {
        name  = "TASKS_QUEUE_PATH"
        value = google_cloud_tasks_queue.jobs.id
      }
      env {
        name  = "TASKS_INVOKER_SA"
        value = google_service_account.invoker.email
      }
      env {
        name = "OTP_SECRET"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.otp.secret_id
            version = "latest"
          }
        }
      }
      # Staging only, until there is an SMS provider: the listed numbers accept the fixed code.
      dynamic "env" {
        for_each = var.otp_test_phones == "" ? {} : {
          OTP_TEST_PHONES = var.otp_test_phones
          OTP_TEST_CODE   = var.otp_test_code
        }
        content {
          name  = env.key
          value = env.value
        }
      }
      env {
        name  = "LEARNING_SAMPLE_CONTENT"
        value = tostring(var.learning_sample_content)
      }
      resources {
        limits = { cpu = "1", memory = "512Mi" }
      }
    }
  }

  lifecycle {
    # Cloud Build owns the image and traffic split after the first apply.
    ignore_changes = [template[0].containers[0].image, client, client_version, traffic]
  }
  depends_on = [google_project_service.apis, google_secret_manager_secret_iam_member.api_reads_otp]
}

# Authentication is the service's own JWT check (Firebase ID token), so the endpoint itself is public.
resource "google_cloud_run_v2_service_iam_member" "public" {
  name     = google_cloud_run_v2_service.api.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# Sweeper: Scheduler (Asia/Tbilisi) re-dispatches jobs whose Cloud Task was never created (principle 8).
resource "google_cloud_scheduler_job" "job_sweep" {
  name      = "job-sweep"
  region    = var.region
  schedule  = var.job_sweep_schedule
  time_zone = "Asia/Tbilisi"

  http_target {
    http_method = "POST"
    uri         = "${local.api_url}/internal/jobs/sweep"
    oidc_token {
      service_account_email = google_service_account.invoker.email
      audience              = local.api_url
    }
  }
  depends_on = [google_project_service.apis]
}

# Idempotency records expire by TTL policy (the app also ignores expired records, as TTL deletion can lag).
resource "google_firestore_field" "idempotency_ttl" {
  collection = "idempotency"
  field      = "expiresAt"
  ttl_config {}
  index_config {} # exempt from indexing: TTL fields do not need it and it avoids hot index writes
  depends_on = [google_firestore_database.default]
}

# Failure -> alert (principle 8): permanently failed jobs log {"alert":"job_failed"}; a log metric counts them.
resource "google_logging_metric" "job_failed" {
  name   = "job_failed"
  filter = "resource.type=\"cloud_run_revision\" AND jsonPayload.alert=~\"^job_\""
  metric_descriptor {
    metric_kind = "DELTA"
    value_type  = "INT64"
  }
}

resource "google_monitoring_notification_channel" "email" {
  count        = var.alert_email == "" ? 0 : 1
  display_name = "DriveNet alerts"
  type         = "email"
  labels       = { email_address = var.alert_email }
}

resource "google_monitoring_alert_policy" "job_failed" {
  display_name = "Background job failed permanently"
  combiner     = "OR"
  conditions {
    display_name = "job_failed > 0"
    condition_threshold {
      filter          = "metric.type=\"logging.googleapis.com/user/${google_logging_metric.job_failed.name}\" AND resource.type=\"cloud_run_revision\""
      comparison      = "COMPARISON_GT"
      threshold_value = 0
      duration        = "0s"
      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_SUM"
      }
    }
  }
  notification_channels = [for c in google_monitoring_notification_channel.email : c.id]
}

# Symptoms students feel: the API failing, or slow (principle 23).
resource "google_monitoring_alert_policy" "api_errors" {
  display_name = "API is answering 5xx"
  combiner     = "OR"
  conditions {
    display_name = "5xx responses in 5 minutes"
    condition_threshold {
      filter          = "metric.type=\"run.googleapis.com/request_count\" AND resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"drivenet-api\" AND metric.labels.response_code_class=\"5xx\""
      comparison      = "COMPARISON_GT"
      threshold_value = var.alert_5xx_per_5_minutes
      duration        = "0s"
      aggregations {
        alignment_period     = "300s"
        per_series_aligner   = "ALIGN_SUM"
        cross_series_reducer = "REDUCE_SUM"
      }
    }
  }
  notification_channels = [for c in google_monitoring_notification_channel.email : c.id]
}

resource "google_monitoring_alert_policy" "api_latency" {
  display_name = "API is slow"
  combiner     = "OR"
  conditions {
    display_name = "95th percentile latency"
    condition_threshold {
      filter          = "metric.type=\"run.googleapis.com/request_latencies\" AND resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"drivenet-api\""
      comparison      = "COMPARISON_GT"
      threshold_value = var.alert_p95_latency_ms
      duration        = "300s"
      aggregations {
        alignment_period     = "60s"
        per_series_aligner   = "ALIGN_DELTA"
        cross_series_reducer = "REDUCE_PERCENTILE_95"
      }
    }
  }
  notification_channels = [for c in google_monitoring_notification_channel.email : c.id]
}

# Sign-up and password-reset codes are temporary: deleted after `purgeAt`.
resource "google_firestore_field" "phone_verification_ttl" {
  project    = var.project_id
  database   = google_firestore_database.default.name
  collection = "phoneVerifications"
  field      = "purgeAt"
  ttl_config {}
}
