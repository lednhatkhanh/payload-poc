variable "database_name" {
  description = "Name of the PostgreSQL database to create."
  type        = string
}

variable "database_user" {
  description = "Name of the PostgreSQL application user to create."
  type        = string
}

variable "database_version" {
  description = "Cloud SQL PostgreSQL version (e.g., POSTGRES_18)."
  type        = string
}

variable "disk_size_gb" {
  description = "Initial SSD disk size in GB for the Cloud SQL instance."
  type        = number
  default     = 10
}

variable "labels" {
  description = "Labels applied to the Cloud SQL instance."
  type        = map(string)
  default     = {}
}

variable "name_prefix" {
  description = "Prefix applied to the randomized Cloud SQL instance name."
  type        = string
}

variable "project_id" {
  description = "Target GCP project ID."
  type        = string
}

variable "region" {
  description = "GCP region for the Cloud SQL instance."
  type        = string
}

variable "tier" {
  description = "Cloud SQL machine tier (ENTERPRISE edition supports db-f1-micro and db-g1-small)."
  type        = string
}
