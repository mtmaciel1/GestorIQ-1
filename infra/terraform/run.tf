resource "google_artifact_registry_repository" "api" {
  repository_id = local.name
  location      = var.region
  format        = "DOCKER"
  labels        = local.labels
  depends_on    = [google_project_service.enabled["artifactregistry.googleapis.com"]]
}

resource "google_service_account" "run" {
  account_id   = "${local.name}-api"
  display_name = "GestorIQ API (${var.environment})"
  depends_on   = [google_project_service.enabled["iam.googleapis.com"]]
}

resource "google_project_iam_member" "cloud_sql_client" {
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${google_service_account.run.email}"
}

resource "google_secret_manager_secret" "runtime" {
  for_each  = var.secret_versions
  secret_id = "${local.name}-${replace(each.key, "_", "-")}"
  labels    = local.labels
  replication {
    auto {}
  }
  depends_on = [google_project_service.enabled["secretmanager.googleapis.com"]]
}

resource "google_secret_manager_secret_iam_member" "runtime" {
  for_each  = google_secret_manager_secret.runtime
  secret_id = each.value.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.run.email}"
}

resource "google_cloud_run_v2_service" "api" {
  count                = var.deploy_api ? 1 : 0
  name                 = "${local.name}-api"
  location             = var.region
  labels               = local.labels
  ingress              = "INGRESS_TRAFFIC_ALL"
  invoker_iam_disabled = true
  deletion_protection  = var.environment == "prod"

  template {
    service_account                  = google_service_account.run.email
    max_instance_request_concurrency = 20
    timeout                          = "30s"
    scaling {
      min_instance_count = 0
      max_instance_count = var.api_max_instances
    }
    vpc_access {
      egress = "PRIVATE_RANGES_ONLY"
      network_interfaces {
        network    = google_compute_network.app.name
        subnetwork = google_compute_subnetwork.run.name
      }
    }

    containers {
      image = var.api_image
      ports {
        container_port = 3000
      }
      resources {
        limits = { cpu = "1", memory = "512Mi" }
      }
      startup_probe {
        period_seconds    = 5
        timeout_seconds   = 4
        failure_threshold = 12
        http_get {
          path = "/ready"
          port = 3000
        }
      }
      liveness_probe {
        period_seconds = 10
        http_get {
          path = "/health"
          port = 3000
        }
      }
      dynamic "env" {
        for_each = merge({
          API_DOCS                 = "false"
          DB_NAME                  = google_sql_database.inventory.name
          DB_USER                  = var.db_user
          DB_POOL_MAX              = "8"
          DB_SYNC                  = "false"
          INSTANCE_CONNECTION_NAME = google_sql_database_instance.inventory.connection_name
          TRUST_PROXY              = "1"
          WEB_ORIGIN               = var.web_origin
          }, var.enable_redis ? {
          REDIS_HOST = google_redis_instance.reports[0].host
          REDIS_PORT = tostring(google_redis_instance.reports[0].port)
        } : {})
        content {
          name  = env.key
          value = env.value
        }
      }
      dynamic "env" {
        for_each = var.secret_versions
        content {
          name = upper(env.key)
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.runtime[env.key].secret_id
              version = env.value
            }
          }
        }
      }
    }
  }

  lifecycle {
    precondition {
      condition     = can(regex("@sha256:[a-f0-9]{64}$", var.api_image))
      error_message = "Provide an Artifact Registry image pinned by digest when enabling the API."
    }
    precondition {
      condition     = can(regex("^https://[a-zA-Z0-9.-]+$", var.web_origin))
      error_message = "Provide the exact HTTPS Firebase Hosting origin when enabling the API."
    }
  }

  depends_on = [
    google_project_service.enabled["run.googleapis.com"],
    google_project_iam_member.cloud_sql_client,
    google_secret_manager_secret_iam_member.runtime,
  ]
}
