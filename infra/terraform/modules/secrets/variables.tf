variable "cms_service_account_email" {
  description = "Email address of the Payload CMS Cloud Run service account."
  type        = string
}

variable "labels" {
  description = "Resource labels applied to Secret Manager secrets."
  type        = map(string)
  default     = {}
}

variable "name_prefix" {
  description = "Prefix applied to Secret Manager secret IDs."
  type        = string
}

variable "project_id" {
  description = "Target GCP project ID."
  type        = string
}

variable "web_service_account_email" {
  description = "Email address of the Payload Web Cloud Run service account."
  type        = string
}
