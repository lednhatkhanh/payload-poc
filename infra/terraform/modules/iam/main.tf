resource "google_service_account" "cms" {
  project      = var.project_id
  account_id   = "${var.name_prefix}-cms-sa"
  display_name = "Payload CMS Cloud Run Service Account"
}

resource "google_service_account" "web" {
  project      = var.project_id
  account_id   = "${var.name_prefix}-web-sa"
  display_name = "Payload Web Cloud Run Service Account"
}

resource "google_storage_bucket_iam_member" "cms_storage_object_admin" {
  bucket = var.bucket_name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.cms.email}"
}
