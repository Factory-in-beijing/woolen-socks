variable "project_id" {
  type        = string
  description = "One GCP project per environment (staging and prod are separate projects)."
}

variable "region" {
  type    = string
  default = "europe-west3"
}

variable "api_image" {
  type        = string
  description = "Container image of the API. Rollouts normally go through Cloud Build; Terraform only sets the initial one."
}

variable "min_instances" {
  type        = number
  default     = 1
  description = "Architecture rule: Cloud Run min instances >= 1 (no cold start for users). Raise from load-test results (B9)."
  validation {
    condition     = var.min_instances >= 1
    error_message = "min_instances must be at least 1 (architecture rule)."
  }
}

variable "max_instances" {
  type    = number
  default = 10
}

variable "firestore_location" {
  type        = string
  default     = "europe-west3"
  description = "Firestore location is permanent once created; keep it in the same region as the API."
}

variable "alert_email" {
  type        = string
  default     = ""
  description = "Where failed-job alerts go. Empty = alert policy is created without a notification channel (add one in the console)."
}

variable "job_sweep_schedule" {
  type        = string
  default     = "*/5 * * * *"
  description = "Cron (Asia/Tbilisi) for re-dispatching jobs that never reached the queue. A working assumption, tune from monitoring."
}

variable "otp_test_phones" {
  type        = string
  default     = ""
  description = "Staging only: comma separated +995 numbers that accept otp_test_code. Leave empty in production."
}

variable "otp_test_code" {
  type        = string
  default     = ""
  description = "Six random digits, set together with otp_test_phones. Whoever knows it can register those numbers."
  validation {
    condition     = var.otp_test_code == "" || can(regex("^[0-9]{6}$", var.otp_test_code))
    error_message = "otp_test_code must be six digits."
  }
  validation {
    condition     = var.otp_test_code != "000000" && var.otp_test_code != "123456"
    error_message = "A deployed server needs a random test code, not the local example."
  }
}

variable "learning_sample_content" {
  type        = bool
  default     = false
  description = "Staging only: serve placeholder tickets until the real ones are loaded."
}
