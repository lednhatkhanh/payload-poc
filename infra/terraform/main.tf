data "google_project" "current" {
  project_id = var.project_id
}

resource "google_project_service" "required" {
  for_each = var.enable_apis ? local.required_apis : toset([])

  project            = var.project_id
  service            = each.value
  disable_on_destroy = false
}

module "artifact_registry" {
  source = "./modules/artifact-registry"

  labels      = local.common_labels
  name_prefix = local.name_prefix
  project_id  = var.project_id
  region      = var.region

  depends_on = [google_project_service.required]
}

module "storage" {
  source = "./modules/storage"

  cors_origins = local.effective_bucket_cors_origins
  labels       = local.common_labels
  name_prefix  = local.name_prefix
  project_id   = var.project_id
  public_read  = var.bucket_public_read
  region       = var.region

  depends_on = [google_project_service.required]
}

module "iam" {
  source = "./modules/iam"

  bucket_name = module.storage.bucket_name
  name_prefix = local.name_prefix
  project_id  = var.project_id

  depends_on = [google_project_service.required]
}

module "secrets" {
  source = "./modules/secrets"

  cms_service_account_email = module.iam.cms_service_account_email
  labels                    = local.common_labels
  name_prefix               = local.name_prefix
  project_id                = var.project_id
  web_service_account_email = module.iam.web_service_account_email

  depends_on = [google_project_service.required]
}

module "cloud_run" {
  count  = var.deploy_services ? 1 : 0
  source = "./modules/cloud-run"

  allow_unauthenticated     = var.allow_unauthenticated
  cms_cpu                   = var.cms_cpu
  cms_image                 = var.cms_image
  cms_max_instances         = var.cms_max_instances
  cms_memory                = var.cms_memory
  cms_min_instances         = var.cms_min_instances
  cms_service_account_email = module.iam.cms_service_account_email
  cms_url                   = var.cms_url
  database_url_secret_id    = module.secrets.database_url_secret_id
  draft_preview_secret_id   = module.secrets.draft_preview_secret_id
  gcs_bucket_name           = module.storage.bucket_name
  gcs_public_base_url       = module.storage.public_base_url
  labels                    = local.common_labels
  name_prefix               = local.name_prefix
  payload_secret_id         = module.secrets.payload_secret_id
  project_id                = var.project_id
  project_number            = data.google_project.current.number
  region                    = var.region
  revalidation_secret_id    = module.secrets.revalidation_secret_id
  web_cpu                   = var.web_cpu
  web_image                 = var.web_image
  web_max_instances         = var.web_max_instances
  web_memory                = var.web_memory
  web_min_instances         = var.web_min_instances
  web_service_account_email = module.iam.web_service_account_email
  web_url                   = var.web_url

  depends_on = [
    google_project_service.required,
    module.iam,
    module.secrets,
  ]
}
