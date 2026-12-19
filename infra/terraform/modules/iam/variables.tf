variable "bucket_name" {
  description = "Name of the GCS media bucket granted to the CMS service account."
  type        = string
}

variable "k8s_namespace" {
  description = "Kubernetes namespace hosting the CMS ServiceAccount."
  type        = string
}

variable "k8s_service_account_name" {
  description = "Kubernetes ServiceAccount name bound via Workload Identity."
  type        = string
}

variable "name_prefix" {
  description = "Prefix applied to the Google Service Account ID."
  type        = string
}

variable "project_id" {
  description = "Target GCP project ID."
  type        = string
}

variable "workload_pool" {
  description = "GKE Workload Identity pool (<project>.svc.id.goog)."
  type        = string
}
