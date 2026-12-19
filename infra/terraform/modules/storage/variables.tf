variable "cors_origins" {
  description = "Allowed CORS origins for media bucket requests."
  type        = list(string)
  default     = []
}

variable "labels" {
  description = "Labels applied to the GCS media bucket."
  type        = map(string)
  default     = {}
}

variable "name_prefix" {
  description = "Prefix applied to the globally unique GCS bucket name."
  type        = string
}

variable "project_id" {
  description = "Target GCP project ID."
  type        = string
}

variable "public_read" {
  description = "Grant roles/storage.objectViewer to allUsers for public media delivery."
  type        = bool
  default     = true
}

variable "region" {
  description = "GCP region for the GCS bucket."
  type        = string
}
