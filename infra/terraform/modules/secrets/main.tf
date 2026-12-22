resource "google_secret_manager_secret" "database_url" {
  project   = var.project_id
  secret_id = "${var.name_prefix}-database-url"
  labels    = var.labels

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret" "payload_secret" {
  project   = var.project_id
  secret_id = "${var.name_prefix}-payload-secret"
  labels    = var.labels

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret" "draft_preview_secret" {
  project   = var.project_id
  secret_id = "${var.name_prefix}-draft-preview-secret"
  labels    = var.labels

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret" "revalidation_secret" {
  project   = var.project_id
  secret_id = "${var.name_prefix}-revalidation-secret"
  labels    = var.labels

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_iam_member" "cms_database_url" {
  project   = var.project_id
  secret_id = google_secret_manager_secret.database_url.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${var.cms_service_account_email}"
}

resource "google_secret_manager_secret_iam_member" "cms_payload_secret" {
  project   = var.project_id
  secret_id = google_secret_manager_secret.payload_secret.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${var.cms_service_account_email}"
}

resource "google_secret_manager_secret_iam_member" "cms_draft_preview_secret" {
  project   = var.project_id
  secret_id = google_secret_manager_secret.draft_preview_secret.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${var.cms_service_account_email}"
}

resource "google_secret_manager_secret_iam_member" "cms_revalidation_secret" {
  project   = var.project_id
  secret_id = google_secret_manager_secret.revalidation_secret.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${var.cms_service_account_email}"
}

resource "google_secret_manager_secret_iam_member" "web_draft_preview_secret" {
  project   = var.project_id
  secret_id = google_secret_manager_secret.draft_preview_secret.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${var.web_service_account_email}"
}

resource "google_secret_manager_secret_iam_member" "web_revalidation_secret" {
  project   = var.project_id
  secret_id = google_secret_manager_secret.revalidation_secret.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${var.web_service_account_email}"
}
