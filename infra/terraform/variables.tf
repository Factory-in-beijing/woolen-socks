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
  type        = number
  default     = 40
  description = "Ceiling, paid for only when used; also caps the bill under abuse. Headroom for 10k concurrent users (working assumption); set it from the load test."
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

variable "alert_5xx_per_5_minutes" {
  type        = number
  default     = 5
  description = "Alert above this many 5xx answers in 5 minutes. A working assumption, tune from monitoring."
}

variable "alert_p95_latency_ms" {
  type        = number
  default     = 3000
  description = "Alert when 95% of requests are no longer faster than this. A working assumption, tune from monitoring."
}

variable "job_sweep_schedule" {
  type        = string
  default     = "* * * * *"
  description = "Cron (Asia/Tbilisi) for re-dispatching jobs that never reached the queue. About once a minute (architecture guide §5.4)."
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

variable "web_origins" {
  type        = list(string)
  default     = []
  description = "Origins of the web app and portals, e.g. https://app.example.ge. Empty = no browser may call the API."
}
