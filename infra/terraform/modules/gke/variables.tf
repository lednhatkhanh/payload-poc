variable "labels" {
  description = "Resource labels applied to the GKE Autopilot cluster."
  type        = map(string)
  default     = {}
}

variable "name_prefix" {
  description = "Prefix applied to the GKE cluster name."
  type        = string
}

variable "network_self_link" {
  description = "Self link of the VPC network for the GKE cluster."
  type        = string
}

variable "pods_range_name" {
  description = "Name of the secondary subnet IP range for pods."
  type        = string
}

variable "project_id" {
  description = "Target GCP project ID."
  type        = string
}

variable "region" {
  description = "GCP region for the GKE Autopilot cluster."
  type        = string
}

variable "services_range_name" {
  description = "Name of the secondary subnet IP range for services."
  type        = string
}

variable "subnet_self_link" {
  description = "Self link of the subnet for the GKE cluster."
  type        = string
}
