locals {
  name_prefix = "${var.project_name}-${var.environment}"

  common_labels = {
    app         = var.project_name
    environment = var.environment
    managed_by  = "terraform"
  }

  required_apis = toset([
    "artifactregistry.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "run.googleapis.com",
    "secretmanager.googleapis.com",
    "storage.googleapis.com",
  ])

  cms_service_name = "${local.name_prefix}-cms"
  web_service_name = "${local.name_prefix}-web"

  cms_deterministic_url = "https://${local.cms_service_name}-${data.google_project.current.number}.${var.region}.run.app"
  web_deterministic_url = "https://${local.web_service_name}-${data.google_project.current.number}.${var.region}.run.app"

  cms_public_url = var.cms_url != "" ? var.cms_url : local.cms_deterministic_url
  web_public_url = var.web_url != "" ? var.web_url : local.web_deterministic_url

  effective_bucket_cors_origins = distinct(concat(
    var.bucket_cors_origins,
    [
      local.cms_public_url,
      local.web_public_url,
    ],
  ))
}
