variable "allow_unauthenticated" {
  description = "Whether to allow unauthenticated public HTTPS requests to Cloud Run services."
  type        = bool
  default     = true
}

variable "bucket_cors_origins" {
  description = "Additional allowed CORS origins for the GCS media bucket (Cloud Run URLs are appended automatically)."
  type        = list(string)
  default     = ["http://localhost:3000", "http://localhost:3001"]
}

variable "bucket_public_read" {
  description = "Whether to grant public read (roles/storage.objectViewer to allUsers) on the GCS media bucket."
  type        = bool
  default     = true
}

variable "cms_cpu" {
  description = "CPU limit for the Payload CMS Cloud Run service."
  type        = string
  default     = "1"
}

variable "cms_image" {
  description = "Container image URI for the Payload CMS Cloud Run service (required when deploy_services=true)."
  type        = string
  default     = ""
}

variable "cms_max_instances" {
  description = "Maximum number of instances for the Payload CMS Cloud Run service."
  type        = number
  default     = 3
}

variable "cms_memory" {
  description = "Memory limit for the Payload CMS Cloud Run service."
  type        = string
  default     = "1Gi"
}

variable "cms_min_instances" {
  description = "Minimum number of instances for the Payload CMS Cloud Run service (0 for scale-to-zero)."
  type        = number
  default     = 0
}

variable "cms_url" {
  description = "Optional public CMS URL override (defaults to the deterministic Cloud Run URL)."
  type        = string
  default     = ""
}

variable "deploy_services" {
  description = "Whether to create or update the Cloud Run services (set false on initial bootstrap before secrets and images exist)."
  type        = bool
  default     = false
}

variable "enable_apis" {
  description = "Whether Terraform should enable required GCP APIs on the target project."
  type        = bool
  default     = true
}

variable "environment" {
  description = "Deployment environment label (e.g., poc, demo, staging)."
  type        = string
  default     = "poc"

  validation {
    condition     = contains(["poc", "demo", "staging"], var.environment)
    error_message = "environment must be poc, demo, or staging."
  }
}

variable "project_id" {
  description = "Target GCP project ID."
  type        = string
}

variable "project_name" {
  description = "Short slug used to prefix GCP resource names."
  type        = string
  default     = "payload-poc"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,20}$", var.project_name))
    error_message = "project_name must be lowercase alphanumeric with hyphens (2-21 chars)."
  }
}

variable "region" {
  description = "Primary GCP region for Cloud Run, GCS, and Artifact Registry."
  type        = string
  default     = "us-central1"
}

variable "web_cpu" {
  description = "CPU limit for the Web storefront Cloud Run service."
  type        = string
  default     = "1"
}

variable "web_image" {
  description = "Container image URI for the Web storefront Cloud Run service (required when deploy_services=true)."
  type        = string
  default     = ""
}

variable "web_max_instances" {
  description = "Maximum number of instances for the Web storefront Cloud Run service."
  type        = number
  default     = 3
}

variable "web_memory" {
  description = "Memory limit for the Web storefront Cloud Run service."
  type        = string
  default     = "512Mi"
}

variable "web_min_instances" {
  description = "Minimum number of instances for the Web storefront Cloud Run service (0 for scale-to-zero)."
  type        = number
  default     = 0
}

variable "web_url" {
  description = "Optional public Web URL override (defaults to the deterministic Cloud Run URL)."
  type        = string
  default     = ""
}
