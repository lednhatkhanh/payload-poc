locals {
  name_prefix = "${var.project_name}-${var.environment}"

  common_labels = {
    app         = var.project_name
    environment = var.environment
    managed_by  = "terraform"
  }

  required_apis = toset([
    "artifactregistry.googleapis.com",
    "compute.googleapis.com",
    "container.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "sqladmin.googleapis.com",
    "storage.googleapis.com",
  ])
}
