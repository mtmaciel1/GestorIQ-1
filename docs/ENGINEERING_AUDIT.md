# Engineering audit

Baseline inspected from the clean original checkout. GestorIQ provides a Portuguese REST API for products, categories, suppliers and users. Express mounts controllers and services using PostgreSQL through pg. The active schema has five business tables, including the product-supplier join. The Sequelize-era models and middleware are outside the active import graph. Historical design notes and Postman material describe the academic delivery.

| Priority | Finding | Response |
| --- | --- | --- |
| Critical | JWT signing had a known fallback. Every authenticated user could manage accounts and change stock. The bootstrap used a default password. | Require configured secrets, enforce database-backed roles and make administrator creation explicit. |
| Critical | A raw PostgreSQL cluster including WAL and database metadata is tracked under data/postgres. Historical examples published default credentials. | Keep this cluster isolated from runtime. Treat its contents as exposed, rotate any reused credentials, and review repository access and historical remediation with the owner. The original files and Git history are preserved. |
| High | Stock was directly overwritten by product edits, with no movement ledger or concurrency control. | Versioned schema, locked transactions and movement history. |
| High | Seed relies on fixed IDs, inserts invalid hashes into demo users and can duplicate products. | Retain the original fixture for attribution and provide a guarded demo seeder with stable SKUs and category resolution. |
| High | No frontend, integration tests or CI workflow. Redis ran without application use and blocked startup. | Build the integrated application and test the operational flow. Cache reports with a bounded PostgreSQL fallback. |
| Medium | CRUD had inconsistent database error mappings, unbounded legacy list calls, little validation, and minimal readiness. | Add pagination for the UI, keep compatible list response bodies, validate inputs and separate readiness from liveness. |
| Medium | Compose used different variable sources for PostgreSQL and the API. | Use one environment file and retain the original PostgreSQL volume. |
| Optional | A logo and palette could not be located in tracked files or names in Git history. The JPEG is an academic ERD. | Use a temporary text wordmark and temporary palette pending original assets. |

This review does not establish whether the tracked database contains real personal data. No rows or credentials from that cluster were displayed or imported.
