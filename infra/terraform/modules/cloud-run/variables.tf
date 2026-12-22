variable "allow_unauthenticated" {
  description = "Whether to grant public unauthenticated access (roles/run.invoker to allUsers) on both Cloud Run services."
  type        = bool
  default     = true
}

variable "cms_cpu" {
  description = "CPU limit for the CMS Cloud Run service."
  type        = string
}

variable "cms_image" {
  description = "Full container image URI for the Payload CMS service."
  type        = string
}

variable "cms_max_instances" {
  description = "Maximum number of instances for the CMS Cloud Run service."
  type        = number
}

variable "cms_memory" {
  description = "Memory limit for the CMS Cloud Run service."
  type        = string
}

variable "cms_min_instances" {
  description = "Minimum number of instances for the CMS Cloud Run service (0 for scale-to-zero)."
  type        = number
}

variable "cms_service_account_email" {
  description = "Service account email attached to the CMS Cloud Run service."
  type        = string
}

variable "cms_url" {
  description = "Explicit public CMS origin override (defaults to deterministic *.run.app URL)."
  type        = string
  default     = ""
}

variable "database_url_secret_id" {
  description = "Secret Manager secret ID containing DATABASE_URL."
  type        = string
}

variable "draft_preview_secret_id" {
  description = "Secret Manager secret ID containing DRAFT_PREVIEW_SECRET."
  type        = string
}

variable "gcs_bucket_name" {
  description = "GCS media bucket name."
  type        = string
}

variable "gcs_public_base_url" {
  description = "Public base HTTPS URL for GCS media objects."
  type        = string
}

variable "labels" {
  description = "Resource labels applied to Cloud Run services."
  type        = map(string)
  default     = {}
}

variable "name_prefix" {
  description = "Prefix applied to Cloud Run service names."
  type        = string
}

variable "payload_secret_id" {
  description = "Secret Manager secret ID containing PAYLOAD_SECRET."
  type        = string
}

variable "project_id" {
  description = "Target GCP project ID."
  type        = string
}

variable "project_number" {
  description = "Numeric GCP project number used for deterministic Cloud Run URLs."
  type        = string
}

variable "region" {
  description = "GCP region for the Cloud Run services."
  type        = string
}

variable "revalidation_secret_id" {
  description = "Secret Manager secret ID containing REVALIDATION_SECRET."
  type        = string
}

variable "web_cpu" {
  description = "CPU limit for the Web Cloud Run service."
  type        = string
}

variable "web_image" {
  description = "Full container image URI for the Web storefront service."
  type        = string
}

variable "web_max_instances" {
  description = "Maximum number of instances for the Web Cloud Run service."
  type        = number
}

variable "web_memory" {
  description = "Memory limit for the Web Cloud Run service."
  type        = string
}

variable "web_min_instances" {
  description = "Minimum number of instances for the Web Cloud Run service (0 for scale-to-zero)."
  type        = number
}

variable "web_service_account_email" {
  description = "Service account email attached to the Web Cloud Run service."
  type        = string
}

variable "web_url" {
  description = "Explicit public Web origin override (defaults to deterministic *.run.app URL)."
  type        = string
  default     = ""
}
