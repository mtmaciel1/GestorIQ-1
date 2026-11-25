resource "google_sql_database_instance" "inventory" {
  name                = local.name
  database_version    = "POSTGRES_17"
  deletion_protection = var.db_deletion_protection
  depends_on          = [google_service_networking_connection.services, google_project_service.enabled["sqladmin.googleapis.com"]]

  settings {
    edition                     = "ENTERPRISE"
    tier                        = var.db_tier
    availability_type           = var.db_regional_ha ? "REGIONAL" : "ZONAL"
    disk_type                   = "PD_SSD"
    disk_size                   = 20
    disk_autoresize             = true
    deletion_protection_enabled = var.db_deletion_protection
    user_labels                 = local.labels

    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.app.id
      ssl_mode        = "ENCRYPTED_ONLY"
    }

    backup_configuration {
      enabled                        = true
      point_in_time_recovery_enabled = true
      transaction_log_retention_days = 7
      start_time                     = "03:00"
      backup_retention_settings {
        retained_backups = 7
        retention_unit   = "COUNT"
      }
    }
  }
}

resource "google_sql_database" "inventory" {
  name     = "gestoriq"
  instance = google_sql_database_instance.inventory.name
}

resource "google_redis_instance" "reports" {
  count              = var.enable_redis ? 1 : 0
  name               = "${local.name}-reports"
  tier               = "BASIC"
  memory_size_gb     = 1
  redis_version      = "REDIS_7_2"
  authorized_network = google_compute_network.app.id
  connect_mode       = "PRIVATE_SERVICE_ACCESS"
  labels             = local.labels
  depends_on         = [google_project_service.enabled, google_service_networking_connection.services]
}
