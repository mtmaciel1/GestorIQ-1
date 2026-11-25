# GestorIQ Terraform

One root module describes independent dev and prod deployments with separate projects and state. The small root is split by networking, data, runtime and monitoring. The example inputs leave Cloud Run disabled until an image, SQL grants, schema, Hosting origin and secret versions are ready. Redis is optional and off. Firebase Hosting is configured separately in the repository root.

## Validate without cloud credentials

```bash
terraform fmt -check -recursive
terraform init -backend=false -input=false
terraform validate
```

Validation checks Terraform and provider schemas. It does not assert project policy, permissions, API quotas, connectivity or deployment success. No cloud resources have been provisioned.

## Inputs and future state

Copy the appropriate `.example.tfvars` to a private environment-specific file and supply a real project ID only for an authorized deployment. Use separate GCS state buckets or prefixes per environment if remote state is later approved. Configure bucket versioning, least-privilege access and protected CI authentication. Keep state and variable files out of source control. Terraform manages Secret Manager containers and IAM bindings. An authorized operator writes payload versions outside Terraform. The application login and SQL grants are prepared separately.

See the [release procedure](../../docs/GCP_DEPLOYMENT.md) for phased startup, database migration and manual Firebase Hosting deployment.
