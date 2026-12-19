variable "labels" {
  description = "Labels applied to the Artifact Registry repository."
  type        = map(string)
  default     = {}
}

variable "name_prefix" {
  description = "Prefix applied to the repository ID."
  type        = string
}

variable "project_id" {
  description = "Target GCP project ID."
  type        = string
}

variable "region" {
  description = "GCP region for the Artifact Registry repository."
  type        = string
}
