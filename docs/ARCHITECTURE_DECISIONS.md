# Architecture decisions

## Keep the existing stack and contract

The active Express controller/service layers and PostgreSQL entities remain in use. Existing unpaged list callers still receive arrays. The React interface requests explicit pagination for tables. Reference selectors use the smaller unpaged category/supplier lists. The PostgreSQL service handles data integrity and exact valuation queries without a separate analytics system.

## Record stock changes in PostgreSQL

A movement and its balance update share a transaction with a lock on the affected product. This protects withdrawals on the same SKU and provides an audit trail. Adjustments set an absolute balance. Products with history can be archived and reactivated. Old balances are retained as pre-ledger opening values. New balances created through the catalog write an opening movement.

## Apply three inventory roles

Administrators manage the inventory catalog and accounts. Operators record movements. Viewers consult the catalog, history and reports. Express checks the persisted role each request, so permission changes apply to existing sessions. Password changes increment the authentication version. Bearer tokens last eight hours and are held in tab-scoped session storage. Logout clears the tab's token. Public registration is off by default and can only create a viewer when enabled. The fixed-window authentication rate limit is per process.

## Cache one shared overview

Cache-aside applies to the overview only, with keys `gestoriq:v1:<namespace>:overview:<database epoch>:<revision>` and a 45-second TTL. PostgreSQL statement triggers advance the revision atomically for product, supplier count and category-name changes. Old snapshots become unreachable after commit and expire. Every request first asks PostgreSQL for the current revision. Redis commands have a short deadline and the application reads PostgreSQL if Redis is disabled or unresponsive. Product records, stock transactions, activity history and user data are served by PostgreSQL. The cache can save repeated aggregation work on a busy dashboard. Measure that benefit before enabling Memorystore.

## Ship Compose locally and model Google Cloud for later

Nginx keeps UI and API same-origin locally. The future Firebase build calls the Cloud Run origin directly with an explicit browser CORS origin. Cloud SQL provides managed relational storage, and Cloud Run keeps the API stateless. Direct VPC egress reaches Cloud SQL via the connector's private endpoint. Terraform describes the resources for a later authorized rollout.

## Use temporary branding

No verified GestorIQ logo or palette was present in the repository. The existing product name is used with a temporary icon and wordmark. Temporary UI colors use dark green `#112523`, primary green `#176d58` and mint `#c2ebd3`. Replace these when the original assets are available.
