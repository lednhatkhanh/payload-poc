locals {
  cms_service_name = "${var.name_prefix}-cms"
  web_service_name = "${var.name_prefix}-web"
  cms_public_url   = var.cms_url != "" ? var.cms_url : "https://${local.cms_service_name}-${var.project_number}.${var.region}.run.app"
  web_public_url   = var.web_url != "" ? var.web_url : "https://${local.web_service_name}-${var.project_number}.${var.region}.run.app"
  cms_web_env_url  = var.cms_url != "" ? var.cms_url : google_cloud_run_v2_service.cms.uri
}

resource "google_cloud_run_v2_service" "cms" {
  name                = local.cms_service_name
  location            = var.region
  project             = var.project_id
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = false
  labels              = var.labels

  template {
    service_account = var.cms_service_account_email
    timeout         = "300s"

    scaling {
      min_instance_count = var.cms_min_instances
      max_instance_count = var.cms_max_instances
    }

    containers {
      image = var.cms_image

      ports {
        container_port = 3001
      }

      resources {
        limits = {
          cpu    = var.cms_cpu
          memory = var.cms_memory
        }
        cpu_idle          = true
        startup_cpu_boost = true
      }

      env {
        name  = "NODE_ENV"
        value = "production"
      }

      env {
        name  = "HOSTNAME"
        value = "0.0.0.0"
      }

      env {
        name  = "RUN_MIGRATIONS"
        value = "true"
      }

      env {
        name  = "CMS_URL"
        value = local.cms_public_url
      }

      env {
        name  = "NEXT_PUBLIC_CMS_URL"
        value = local.cms_public_url
      }

      env {
        name  = "WEB_URL"
        value = local.web_public_url
      }

      env {
        name  = "GCS_BUCKET"
        value = var.gcs_bucket_name
      }

      env {
        name  = "GCS_PROJECT_ID"
        value = var.project_id
      }

      env {
        name  = "GCS_PUBLIC_BASE_URL"
        value = var.gcs_public_base_url
      }

      env {
        name = "DATABASE_URL"
        value_source {
          secret_key_ref {
            secret  = var.database_url_secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "PAYLOAD_SECRET"
        value_source {
          secret_key_ref {
            secret  = var.payload_secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "DRAFT_PREVIEW_SECRET"
        value_source {
          secret_key_ref {
            secret  = var.draft_preview_secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "REVALIDATION_SECRET"
        value_source {
          secret_key_ref {
            secret  = var.revalidation_secret_id
            version = "latest"
          }
        }
      }

      startup_probe {
        http_get {
          path = "/api/health"
          port = 3001
        }
        initial_delay_seconds = 5
        period_seconds        = 5
        timeout_seconds       = 5
        failure_threshold     = 30
      }

      liveness_probe {
        http_get {
          path = "/api/health"
          port = 3001
        }
        period_seconds    = 20
        timeout_seconds   = 5
        failure_threshold = 3
      }
    }
  }
}

resource "google_cloud_run_v2_service" "web" {
  name                = local.web_service_name
  location            = var.region
  project             = var.project_id
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = false
  labels              = var.labels

  template {
    service_account = var.web_service_account_email
    timeout         = "60s"

    scaling {
      min_instance_count = var.web_min_instances
      max_instance_count = var.web_max_instances
    }

    containers {
      image = var.web_image

      ports {
        container_port = 3000
      }

      resources {
        limits = {
          cpu    = var.web_cpu
          memory = var.web_memory
        }
        cpu_idle          = true
        startup_cpu_boost = true
      }

      env {
        name  = "NODE_ENV"
        value = "production"
      }

      env {
        name  = "HOSTNAME"
        value = "0.0.0.0"
      }

      env {
        name  = "CMS_URL"
        value = local.cms_web_env_url
      }

      env {
        name  = "NEXT_PUBLIC_CMS_URL"
        value = local.cms_web_env_url
      }

      env {
        name  = "WEB_URL"
        value = local.web_public_url
      }

      env {
        name = "DRAFT_PREVIEW_SECRET"
        value_source {
          secret_key_ref {
            secret  = var.draft_preview_secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "REVALIDATION_SECRET"
        value_source {
          secret_key_ref {
            secret  = var.revalidation_secret_id
            version = "latest"
          }
        }
      }

      startup_probe {
        http_get {
          path = "/api/health"
          port = 3000
        }
        initial_delay_seconds = 5
        period_seconds        = 5
        timeout_seconds       = 5
        failure_threshold     = 20
      }

      liveness_probe {
        http_get {
          path = "/api/health"
          port = 3000
        }
        period_seconds    = 20
        timeout_seconds   = 5
        failure_threshold = 3
      }
    }
  }
}

resource "google_cloud_run_v2_service_iam_member" "cms_public" {
  count = var.allow_unauthenticated ? 1 : 0

  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.cms.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_cloud_run_v2_service_iam_member" "web_public" {
  count = var.allow_unauthenticated ? 1 : 0

  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.web.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}
