# Portfolio demonstration and visual prompts

## Two-minute live demo

| Time | What to show |
| --- | --- |
| 0:00–0:20 | Introduce the academic team’s inventory API, the need to connect product records and supplier relationships, and Nicolas de Jesus Silva’s Tech Lead role during the team project. |
| 0:20–0:40 | Sign in, point out active products and the low-stock queue, and open a product to show its SKU, category, cost and suppliers. |
| 0:40–1:10 | Create or choose an isolated demo product with 10 units. Record a withdrawal of 7 and show the new balance of 3 in the ledger and dashboard. Show that a withdrawal of 5 cannot proceed. |
| 1:10–1:40 | Explain the product row lock, PostgreSQL transaction, and Redis revision-based report cache. Point out that Nginx serves the Vite build and routes API requests over the private Compose network. |
| 1:40–2:00 | Show Terraform validation, the CI steps and the proposed GCP architecture. Explain why PostgreSQL stays central and why the optional managed cache is initially off. |

The original academic contribution was collaborative. Discuss modernization as a subsequent phase. The project owner’s confirmed original role is Tech Lead. Attribute individual decisions or deliverables only when supported by the project history or known team records.

## Visual prompts

Use the actual browser captures in [screenshots](screenshots/) where indicated. The checked-in screenshots use the temporary GestorIQ colors because the original branding assets were unavailable. When supplied, use the original logo and extract its actual colors before generating a portfolio visual. Preserve screenshot text, charts, data and labels exactly. Keep overlays outside the screenshot. Use vector-sharp lettering and consistent alignment in wide layouts.

1. **GestorIQ product showcase.** Create a clean 16:9 portfolio cover with the real desktop dashboard centered, the real mobile dashboard to its right and a small crop of the verified product table below. Use the original wordmark or the temporary branding only if explicitly labeled. Frame the screenshots with subtle device outlines on a neutral background and a single headline, “GestorIQ · Inventory management”. Keep all displayed numbers and charts intact. Use the palette sampled from the provided branding and maintain contrast around the captures.
2. **GCP reference architecture.** Build a horizontal infrastructure infographic from the approved architecture and network diagrams. Start with the browser and Firebase Hosting, show separate HTTPS API traffic to Cloud Run, then a visibly bounded VPC and private Cloud SQL. Draw a dashed optional Memorystore path. Place Secret Manager, IAM, Artifact Registry, Cloud Logging and Cloud Monitoring near the services they support. Add the literal label “Proposed production architecture — Not provisioned.” Use the GestorIQ palette and a single narrow strip from the real dashboard as a product reference. Avoid cloud console replicas.
3. **PostgreSQL and inventory transactions.** Lay out the six business entities from the implemented ERD with readable primary and foreign key marks. Include an adjacent stock flow showing 10 units, locked withdrawal of 7, commit at 3, then a rejected withdrawal of 5 with the balance held at 3. Show the movement row and balance update inside the same transaction boundary. Borrow the colors from GestorIQ and place the real product screenshot in a small companion panel. Do not add joins or tables beyond the supplied schema.
4. **Docker, Redis and Nginx.** Create a Compose topology infographic using the actual local wiring. Show the browser reaching loopback Nginx, static React assets served by Nginx, and API requests forwarded to Express. Enclose PostgreSQL and Redis in the private application network. Attach a named persistent volume only to PostgreSQL and label Redis “Optional report cache · 45s TTL”. Use the real desktop dashboard as the browser reference and the GestorIQ palette for network and data boundaries.
5. **Terraform and engineering workflow.** Create a left-to-right diagram with GitHub pull request, dependencies and lint, unit tests, Vite build, Docker validation, integration and Playwright verification. Include a parallel Terraform formatting and validation lane and a dashed path labeled “Future authorized manual release”. Use an actual screenshot of the product UI as context and only use a terminal capture if it comes from executed project checks. Do not add pipeline badges with fabricated results.
