variable "bucket_name" {
  description = "Name of the GCS media bucket granted to the CMS service account."
  type        = string
}

variable "name_prefix" {
  description = "Prefix applied to IAM service account IDs."
  type        = string
}

variable "project_id" {
  description = "Target GCP project ID."
  type        = string
}
