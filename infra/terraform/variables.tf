variable "project_id" {
  type        = string
  description = "Existing Google Cloud project with billing and authorized Terraform access."
}
variable "region" {
  type        = string
  default     = "us-central1"
  description = "Shared region for Cloud Run, the VPC subnet, Cloud SQL, and optional Redis."
}
variable "environment" {
  type = string
  validation {
    condition     = contains(["dev", "prod"], var.environment)
    error_message = "Choose dev or prod."
  }
}
variable "subnet_cidr" {
  type        = string
  default     = "10.20.0.0/26"
  description = "Dedicated Cloud Run egress subnet, /26 or larger."
}
variable "db_tier" {
  type    = string
  default = "db-custom-1-3840"
}
variable "db_regional_ha" {
  type    = bool
  default = false
}
variable "db_deletion_protection" {
  type    = bool
  default = true
}
variable "db_user" {
  type        = string
  default     = "gestoriq_runtime"
  description = "Least-privilege SQL role provisioned separately with the referenced password."
}
variable "enable_redis" {
  type    = bool
  default = false
}
variable "deploy_api" {
  type        = bool
  default     = false
  description = "Enable after pushing the API image, migrating the database, and creating the referenced secret versions."
}
variable "api_image" {
  type        = string
  default     = ""
  description = "Fully qualified Artifact Registry image, pinned by SHA-256 digest."
}
variable "web_origin" {
  type        = string
  default     = ""
  description = "Exact HTTPS origin of the Firebase Hosting application, no path or trailing slash."
}
variable "secret_versions" {
  type = object({
    db_password = string
    jwt_secret  = string
  })
  default = {
    db_password = "1"
    jwt_secret  = "1"
  }
  validation {
    condition     = alltrue([for n in values(var.secret_versions) : can(regex("^[1-9][0-9]*$", n))])
    error_message = "Use explicitly pinned numeric Secret Manager versions."
  }
}
variable "api_max_instances" {
  type    = number
  default = 4
  validation {
    condition     = var.api_max_instances >= 1 && var.api_max_instances <= 10 && floor(var.api_max_instances) == var.api_max_instances
    error_message = "Choose a whole number from 1 to 10 and check the Cloud SQL connection budget."
  }
}
variable "notification_channels" {
  type        = list(string)
  default     = []
  description = "Existing Cloud Monitoring notification channel IDs. Leave empty to skip the optional 5xx alert."
}
