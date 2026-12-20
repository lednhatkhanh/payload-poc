variable "bucket_cors_origins" {
  description = "Allowed CORS origins for direct browser uploads/downloads against the GCS media bucket."
  type        = list(string)
  default     = ["http://localhost:3000", "http://localhost:3001"]
}

variable "bucket_public_read" {
  description = "Whether to grant public read (roles/storage.objectViewer to allUsers) on the GCS media bucket."
  type        = bool
  default     = true
}

variable "database_name" {
  description = "Name of the PostgreSQL database created for Payload CMS."
  type        = string
  default     = "payload"
}

variable "database_tier" {
  description = "Cloud SQL machine tier. Shared-core tiers (db-f1-micro, db-g1-small) require ENTERPRISE edition."
  type        = string
  default     = "db-f1-micro"
}

variable "database_user" {
  description = "Name of the PostgreSQL user created for Payload CMS."
  type        = string
  default     = "payload_app"
}

variable "database_version" {
  description = "Cloud SQL PostgreSQL major version."
  type        = string
  default     = "POSTGRES_18"

  validation {
    condition     = contains(["POSTGRES_16", "POSTGRES_17", "POSTGRES_18"], var.database_version)
    error_message = "database_version must be POSTGRES_16, POSTGRES_17, or POSTGRES_18."
  }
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

variable "k8s_namespace" {
  description = "Kubernetes namespace hosting the Payload CMS and Web workloads."
  type        = string
  default     = "payload-poc"
}

variable "k8s_service_account_name" {
  description = "Kubernetes ServiceAccount name bound to the CMS Google Service Account via Workload Identity."
  type        = string
  default     = "payload-cms"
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
  description = "Primary GCP region for GKE Autopilot, Cloud SQL, GCS, and Artifact Registry."
  type        = string
  default     = "us-central1"
}
