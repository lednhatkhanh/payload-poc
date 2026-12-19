# Random suffix avoids GCP's 7-day Cloud SQL instance name reuse reservation
# when recreating ephemeral POC environments after `terraform destroy`.
resource "random_id" "instance_suffix" {
  byte_length = 4
}

resource "random_password" "db_password" {
  length  = 32
  special = false
}

resource "google_sql_database_instance" "main" {
  name             = "${var.name_prefix}-pg-${random_id.instance_suffix.hex}"
  project          = var.project_id
  region           = var.region
  database_version = var.database_version

  # Terraform-level deletion guard disabled for zero-residual POC teardown.
  deletion_protection = false

  settings {
    # ENTERPRISE edition is required on PostgreSQL 16+ for shared-core tiers
    # (db-f1-micro / db-g1-small).
    edition           = "ENTERPRISE"
    tier              = var.tier
    availability_type = "ZONAL"
    disk_type         = "PD_SSD"
    disk_size         = var.disk_size_gb
    disk_autoresize   = false
    user_labels       = var.labels

    # GCP API-level deletion guard & backup retention disabled for clean teardown.
    deletion_protection_enabled = false
    retain_backups_on_delete    = false

    # Require Cloud SQL Auth Proxy / official connectors; no direct IP access.
    connector_enforcement = "REQUIRED"

    backup_configuration {
      enabled                        = false
      point_in_time_recovery_enabled = false
    }

    # Public IP with empty authorized_networks avoids Private Service Access (PSA)
    # peering teardown traps while blocking all direct internet connections.
    ip_configuration {
      ipv4_enabled = true
      ssl_mode     = "ENCRYPTED_ONLY"
    }

    database_flags {
      name  = "cloudsql.iam_authentication"
      value = "on"
    }
  }
}

resource "google_sql_database" "payload" {
  name            = var.database_name
  project         = var.project_id
  instance        = google_sql_database_instance.main.name
  deletion_policy = "ABANDON"
}

resource "google_sql_user" "payload" {
  name            = var.database_user
  project         = var.project_id
  instance        = google_sql_database_instance.main.name
  password        = random_password.db_password.result
  deletion_policy = "ABANDON"
}
