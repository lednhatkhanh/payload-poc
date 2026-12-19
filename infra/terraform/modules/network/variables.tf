variable "name_prefix" {
  description = "Prefix applied to VPC and subnet names."
  type        = string
}

variable "pods_cidr" {
  description = "Secondary IPv4 CIDR range for GKE pods."
  type        = string
  default     = "10.40.0.0/14"
}

variable "project_id" {
  description = "Target GCP project ID."
  type        = string
}

variable "region" {
  description = "GCP region for the subnet."
  type        = string
}

variable "services_cidr" {
  description = "Secondary IPv4 CIDR range for GKE services."
  type        = string
  default     = "10.44.0.0/20"
}

variable "subnet_cidr" {
  description = "Primary IPv4 CIDR range for GKE nodes."
  type        = string
  default     = "10.10.0.0/20"
}
