# Stakeholder Demo Guide & Enterprise Pitch Kit

> **Target:** Executive & technical stakeholder walkthrough demonstrating the consolidated self-hosted Payload CMS shipping portal POC (inspired by [ONE Line](https://www.one-line.com/en)) and framing the decision for **Payload Enterprise**.  
> **Companion Artifacts:** [Executive Presentation Deck (16 Slides)](https://docs.google.com/presentation/d/1lFbCdzquTOC5Lu8jVktv0ARn-LeL2CJogFi7Z5sVd58/edit) • [Pre-Demo Self-Testing Checklist](./pre-demo-testing-checklist.md)  
> **Primary Sources:** All architectural claims, limits, and licensing facts in this guide are grounded in [docs/research/payload-cms-poc-architecture.md](./research/payload-cms-poc-architecture.md) and its linked official documentation.

---

## 1. Executive Summary: 27 Legacy Drupal Sites → 1 Code-First Payload Monorepo

Container shipping operations currently span **1 Global corporate site + 26 Country Local Information portals** across 7 shipping regions (**Africa, Asia, Europe, Latin America, Middle East, North America, Oceania**). Operating 27 separate Drupal sites multiplies operational risk and total cost of ownership.

| Dimension | Legacy: 27 Drupal Sites | Proposed: 1 Payload CMS Monorepo | Primary Source |
| :--- | :--- | :--- | :--- |
| **Databases** | **27 isolated DBs** (`sites/<domain>/settings.php`) | **1 PostgreSQL DB** with `tenant_id` foreign keys & composite indexes | [Drupal Multisite](https://www.drupal.org/docs/multisite-drupal), [Payload Multi-Tenant](https://github.com/payloadcms/payload/blob/v3.90.2/docs/plugins/multi-tenant.mdx) |
| **Schema & Config** | **Config-first YAML** (`config/sync` + `Config Split`); active config lives in each DB, causing **configuration drift** if edited in UI | **Code-first TypeScript** (`payload.config.ts`) in Git; schema cannot drift across countries | [Drupal Config Management](https://www.drupal.org/docs/configuration-management/managing-your-sites-configuration) |
| **Upgrades & Governance** | `drush --uri=... updatedb` & `config:import` × 27 sites + 27 backups | Single **`payload migrate`** command executed in CI/CD against 1 DB | [Drupal Drush Workflow](https://www.drupal.org/docs/configuration-management/workflow-using-drush), [Payload Migrations](https://github.com/payloadcms/payload/blob/v3.90.2/docs/database/migrations.mdx) |
| **Global vs. Country Rollups** | Requires Feeds/API syndication across 27 sites | Native SQL/REST queries across Global + all 26 countries in one platform | [Payload Postgres](https://github.com/payloadcms/payload/blob/v3.90.2/docs/database/postgres.mdx) |
| **Type Safety & Velocity** | PHP/Twig + manual decoupled JSON:API types | End-to-end TypeScript (`payload-types.ts` → `@payloadcms/sdk` → React 19) | [Payload Generating Types](https://github.com/payloadcms/payload/blob/main/docs/typescript/generating-types.mdx) |
| **Total Cost of Ownership** | 27× upgrade cycles, DB hosting, backup orchestration, drift remediation | 1× CMS service, 1× Next.js storefront, 1× Cloud SQL instance, unified CI/CD | [Architecture Research §5.1](./research/payload-cms-poc-architecture.md) |

**Strategic Takeaway:** Validate the **27-to-1 consolidation**, TypeScript schema governance, multi-tenant RBAC, multilingual publishing (`en` / `vi` / `ja`), Live Preview, and AI/MCP readiness at **\$0 software license cost** using MIT-licensed self-hosted Payload OSS—then adopt **Payload Enterprise** selectively to gain turnkey SAML/OIDC SSO, click-to-edit Visual Editor, formal Approval Workflows/Audit Logs, and enterprise SLAs for production.

---

## 2. Reproducible Local Demo Setup

### 2.1 Prerequisites
- Node.js `>=26.13.1` (see `.node-version`)
- `pnpm@12.30.1`
- Docker Desktop / Docker Engine (for PostgreSQL 18 via `compose.yaml`)

### 2.2 Configure Environment, Start PostgreSQL, Seed & Boot Both Apps

```bash
# 1. Copy example env files and set matching DRAFT_PREVIEW_SECRET and REVALIDATION_SECRET
#    values in both files (required for cross-app Live Preview and cache revalidation)
cp apps/cms/.env.example apps/cms/.env
cp apps/web/.env.example apps/web/.env

# 2. Start local PostgreSQL 18
docker compose up -d postgres

# 3. Install workspace dependencies
pnpm install --frozen-lockfile

# 4. Seed stakeholder demo data (idempotent)
pnpm --filter cms seed

# 5. Run CMS (:3001) and Storefront (:3000) in parallel
pnpm dev
```

*(Schema note: Production runs versioned Drizzle migrations committed at `apps/cms/src/migrations/20261219_033827_initial_schema.ts` via `pnpm --filter cms migrate`. In local development, Drizzle `push: true` (`NODE_ENV !== 'production'`) syncs schema automatically. Use `pnpm --filter cms migrate:create` when adding new schema changes.)*

*(Optional: override the default local demo account password before seeding with `DEMO_USER_PASSWORD=<your-local-password> pnpm --filter cms seed`.)*

### 2.3 Seeded Demo Accounts (Local POC Only)

Default password for all local demo accounts is `OnePocDemo!2026` (overridable via `DEMO_USER_PASSWORD`). All **10 accounts** cover the **7-role RBAC model** with strict four-eyes review separation and locale-scoped translation.

| Role | Email | Tenant Scope | Locales | Capabilities & Guardrails |
| :--- | :--- | :--- | :--- | :--- |
| **Global Admin** | `global-admin@one-poc.example` | All 27 tenants (`global` + 26 countries) | All | Full CRUD, user/tenant management, publish per locale, all Audit Logs, global MCP access |
| **Global Editor** | `global-editor@one-poc.example` | All 27 tenants | All | Author & explicit **Save Draft** across all tenants; delete unpublished drafts only; **blocked (`403`)** from publishing/approving |
| **Global Reviewer** | `global-reviewer@one-poc.example` | All 27 tenants | Review only | Strict four-eyes: approve/request changes & publish per locale across regions, Audit Logs & Form Submissions; **cannot create/edit content fields** (UI-locked + `403`) |
| **Global Translator** | `global-translator@one-poc.example` | All 27 tenants | `vi`, `ja` | Localized fields only across all tenants in `vi`/`ja`; structural fields (`slug`, `category`, etc.) UI-locked; **blocked (`403`)** on `en`, create/delete, publish |
| **Country Reviewer (VN)** | `vn-reviewer@one-poc.example` | `vn` only | Review only | Approve/publish `vn` docs per locale, `vn`-only Audit Logs & Form Submissions; strict four-eyes (content fields UI-locked) |
| **Country Editor (VN)** | `vn-editor@one-poc.example` | `vn` only | All | Only 3 pages, 2 news, 1 form; explicit **Save Draft** & submit `in_review`; **blocked (`403`)** from publishing or other countries |
| **Country Translator (VN)** | `vn-translator@one-poc.example` | `vn` only | `vi` | Localized fields only in `vi` on `vn`; `slug` & `en` UI-locked; **blocked (`403`)** on `en`/`ja`, structural fields, and other tenants |
| **Country Reviewer (JP)** | `jp-reviewer@one-poc.example` | `jp` only | Review only | Approve/publish `jp` docs per locale, `jp`-only Audit Logs & Form Submissions; strict four-eyes; **cannot see** `vn` submissions |
| **Country Editor (JP)** | `jp-editor@one-poc.example` | `jp` only | All | Only `jp` docs; explicit **Save Draft** & submit `in_review`; blocked from publishing or viewing other countries |
| **Country Translator (JP)** | `jp-translator@one-poc.example` | `jp` only | `ja` | Localized fields only in `ja` on `jp`; `slug` & `en` UI-locked; **blocked (`403`)** on `en`/`vi`, structural fields, and other tenants |

### 2.4 What `pnpm --filter cms seed` Populates (Idempotent)

Running `pnpm --filter cms seed` twice back-to-back produces **zero duplicates** and sends **zero outbound revalidation webhooks** (`context: { disableRevalidate: true }`):

- **27 Tenants** (1 `global` + 26 countries spanning Africa, Asia, Europe, Latin America, Middle East, North America, and Oceania)
- **10 Site Settings & 10 Navigation records** (`global`, `jp`, `vn`, `sg`, `us`, `de`, `br`, `ae`, `za`, `au`)
- **10 Public Real Maritime Media assets** (real maritime photography uploaded with Sharp responsive sizes, focal points `focalX`/`focalY`, and localized `alt`/`caption`)
- **16 Pages** covering **all 7 shipping layout blocks** (`hero`, `serviceGrid`, `localOffices`, `schedulesCutoffs`, `localChargesTariffs`, `advisoryBanner`, `richContent`), **embedded Lexical blocks**, and all editorial states (`draft`, `in_review`, `changes_requested`, `approved`/`published`)
- **15 News Articles** covering **all 5 categories** (`advisory`, `service-update`, `press-release`, `local-notice`, `sustainability`) across all 7 regions and all 4 editorial states
- **8 Tenant-Scoped Localized Forms** (`global-inquiry`, `contact-our-sales-team`, `vn-bl-amendment`, `jp-bl-amendment`, `sg-local-feedback`, `de-equipment-release`, `us-bl-amendment`, `us-customer-inquiry`)
- **10 Role-Specific Demo Users**

---

## 3. End-to-End Live Demo Walkthrough (10 Capabilities)

Open **Payload Admin** at `https://cms.136.81.119.34.nip.io/admin` (local fallback: `http://localhost:3001/admin`) and the **Public Storefront** at `https://web.136.81.119.34.nip.io/en` (local fallback: `http://localhost:3000/en`).

### Step 1: Global Admin vs. 7-Role Multi-Tenant Isolation & Field Locks
1. Log into `http://localhost:3001/admin` as **`global-admin@one-poc.example`**.
   - Show **Tenants** (27 total across 7 shipping regions), **Pages** (16 total), and **News** (15 total).
2. Log out and sign in as **`vn-editor@one-poc.example`**.
   - Confirm only **Vietnam (`vn`)** content is visible (3 pages, 2 news items, 1 form); Japan, Singapore, Germany, and Global documents are completely hidden by `@payloadcms/plugin-multi-tenant`.
   - Note that publishing controls and other tenants are blocked server-side via role-gated access control (not just hidden in UI), and non-editable fields are visually locked per role (e.g., `slug`/structural fields disabled for translators; content fields disabled for reviewers).

### Step 2: Unified Newsroom & Country Local News
1. Open **`http://localhost:3000/en/newsroom`** to view Global corporate news merged with regional advisories from all 7 shipping regions (only `_status: 'published'` and `published: true` items appear).
2. Open **`http://localhost:3000/en/local-information/vn`** to see Vietnam-specific local news (`vn-cat-lai-export-cutoff-update`), offices, schedules, and charges.
3. Visit **`http://localhost:3000/en/local-information`** to browse the regional directory inspired by `one-line.com/en/local-information`.

### Step 3: Multilingual Switching (`en` / `vi` / `ja`), Per-Locale Publishing & Graceful English Fallback
1. Visit **`http://localhost:3000/en`**, **`http://localhost:3000/vi`**, and **`http://localhost:3000/ja`**.
   - Note language (`ja`, ISO 639-1 / BCP 47) is kept strictly orthogonal from country tenant slug (`jp`, ISO 3166-1), e.g., `/ja/local-information/jp`.
   - Show that primary header navigation links (deduplicated across CMS & core routes) and modular block links preserve the active locale (`/ja/services`, `/vi/services`).
2. Visit **`http://localhost:3000/ja/services`**: the page title renders in Japanese (`グローバル定期船サービス`), while the intentionally untranslated `summary` and body gracefully fall back to English (`en`).
3. Visit **`http://localhost:3000/vi/newsroom`**: the FP2 service update title renders in Vietnamese while its intentionally untranslated `summary` falls back to English.
4. Explain **per-locale publishing (`defaultLocalePublishOption: 'active'`)**: publishing an English notice (**Publish in English**) keeps unpublished `vi`/`ja` drafts completely hidden; public `/vi` and `/ja` automatically fall back to the published English text until each locale is explicitly published.

### Step 4: Interactive Quick Operations, Modular Shipping Blocks & 6-Tab Local Information Portals
1. On the homepage (**`http://localhost:3000/en`**), demo the interactive **Quick Operations** bar (`Track` displays a dismissible sample shipment status card; `Schedules` routes to `/services`; `Quote`/`Book` route to `/contact-us/contact-our-sales-team`) and the **Track Cargo** header button.
2. Open the Global corporate pages—**`http://localhost:3000/en`**, **`http://localhost:3000/en/services`**, and **`http://localhost:3000/en/sustainability`**—to inspect `hero`, `serviceGrid`, `advisoryBanner`, `schedulesCutoffs`, and `richContent`.
3. Open the Country portals—**`http://localhost:3000/en/local-information/vn`** and **`http://localhost:3000/en/local-information/jp`**—to walk through the **6-tab Country Portal** (`Overview`, `Import`, `Export`, `Local Charges`, `Local Solutions`, `Resources`), combined **Local + Global news** scope filters, `localOffices`, `schedulesCutoffs`, `localChargesTariffs`, `advisoryBanner`, and embedded Lexical blocks inside rich text content.
4. Together these cover all 7 reusable shipping blocks (`hero`, `serviceGrid`, `localOffices`, `schedulesCutoffs`, `localChargesTariffs`, `advisoryBanner`, `richContent`). Show how editing a block in Payload Admin preserves schema consistency across every country portal without Drupal YAML drift.

### Step 5: Tenant-Scoped Localized Forms, Contact Us Hub & Server-Stamped Submission Integrity
1. View the **8 seeded forms**:
   - Multilingual (`en`/`vi`/`ja` labels): Global portal (`global-inquiry` in `en`/`vi`/`ja`), Vietnam portal (`vn-bl-amendment` in `en`/`vi`), and Japan portal (`jp-bl-amendment` in `en`/`ja`)
   - Global Sales & English-seeded (`en`) examples: `contact-our-sales-team`, Singapore (`sg-local-feedback`), Germany (`de-equipment-release`), and United States (`us-bl-amendment`, `us-customer-inquiry`)
2. Open **`http://localhost:3000/en/contact-us`** to show Customer Service vs. Sales routing cards and the searchable Local Offices directory, then launch the **2-step Sales Team inquiry wizard** at **`http://localhost:3000/en/contact-us/contact-our-sales-team`**.
3. Submit a test B/L amendment on the Vietnam portal and inspect **Form Submissions** as `global-admin@one-poc.example` or `vn-reviewer@one-poc.example`.
4. Explain the security guarantee in `apps/cms/src/plugins/formBuilder.ts`: the `tenant` field on `form-submissions` has `create: () => false` / `update: () => false` and is derived strictly **server-side** from the parent form (`stampSubmissionTenantFromForm`), preventing spoofed cross-tenant submissions.

### Step 6: Cross-App Live Preview & On-Demand Cache Revalidation
1. In Payload Admin (`:3001`), open the **`vn` `home`** or **`global` `home`** page and click **Live Preview**.
   - Payload loads the storefront (`:3000`) via `/api/draft?path=...&previewSecret=...` inside an iframe allowed by CSP `frame-ancestors`.
   - Switch between **Mobile / Tablet / Desktop** breakpoints and confirm draft edits refresh immediately via `<RefreshRouteOnSave />`.
2. Publish an approved change: `apps/cms/src/hooks/revalidate.ts` fires an HMAC-SHA256 signed POST webhook (`X-Revalidation-Signature`) to `apps/web/src/app/api/revalidate`, invalidating affected Next.js cache tags and paths across `en`/`vi`/`ja` (skipped automatically on unpublished draft saves and during seeding).

### Step 7: Free/OSS Editorial Review Workflow, Explicit Drafts, Field Locks & Per-Locale Publish
1. Sign in as **`vn-editor@one-poc.example`** and open **`/admin/collections/news/create`** (or **`Cat Lai & CMIT Terminal Guide`**, `reviewStatus: in_review`).
   - Confirm **`autosave: false`** disables surprise auto-created drafts and shows the explicit **Save Draft** button (with no Publish button).
   - Attempt to set `_status: published` or `reviewStatus: approved` — blocked server-side with `403`.
2. Sign in as **`vn-translator@one-poc.example`** and open a Vietnam News article:
   - In **English**, both `Slug` and `Title` are visually disabled/locked.
   - Switch Locale to **Tiếng Việt**: `Title` unlocks for translation while `Slug` (and other structural fields) remain locked.
   - Raw API tampering against `en`, `ja`, or `slug` still fails with `403` (via `captureRawUpdateDataHook` before field stripping).
3. Sign in as **`vn-reviewer@one-poc.example`** or **`global-reviewer@one-poc.example`**:
   - Confirm strict four-eyes separation: content fields (`Title`, `Slug`) are disabled/locked in Admin UI, while `reviewNotes` and **Publish in English** (`defaultLocalePublishOption: 'active'`) are available.
   - Publishing English leaves any unpublished `vi` draft hidden (`/vi` falls back to English) until explicitly published in `vi`.
   - Each transition enqueues an async `notifyEditorialReview` job in Payload's Jobs Queue (`apps/cms/src/workflows/editorialReview.ts`).

### Step 8: Append-Only Audit Logs (Mutations, Logins, Redaction & Immutability)
1. As **`global-admin@one-poc.example`**, open **Audit Logs** (`/admin/collections/audit-logs`).
   - Show entries for seeded mutations and your recent logins across `users`, `pages`, `news`, `forms`, `media`, and `tenants`.
   - Confirm sensitive secret keys (`password`, `salt`, `hash`, `token`, `apiKey`, etc.) are **stripped/omitted** from logged `metadata`, whereas `submissionData` PII values are replaced with `'[REDACTED]'`.
   - Confirm `create`, `update`, and `delete` are hardcoded `false` (append-only immutability).
2. Switch to **`vn-reviewer@one-poc.example`**: Audit Logs are filtered strictly to Vietnam (`tenant == vn`). Switch to **`vn-editor@one-poc.example`**: Audit Log access is denied.

### Step 9: Tenant-Scoped Payload MCP Server (`POST /api/mcp`)
1. As `global-admin@one-poc.example` and `vn-editor@one-poc.example`, issue MCP API keys under **MCP API Keys** in Payload Admin.
2. Call the custom **`shippingPortalSummary`** tool against `http://localhost:3001/api/mcp`:

```bash
curl -sS -X POST http://localhost:3001/api/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H 'Authorization: users API-Key <YOUR_MCP_API_KEY>' \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "shippingPortalSummary",
      "arguments": { "locale": "en" }
    }
  }'
```

3. Compare outputs:
   - The **Global Admin** key returns counts across all **27 tenants** (16 pages, 15 news).
   - The **Vietnam Editor** key returns **only `vn`** (3 pages, 2 news) because `overrideAuth` + `overrideAccess: false` enforce the authenticated user's exact multi-tenant permissions inside both built-in and custom MCP tools (`apps/cms/src/plugins/mcp.ts`).

### Step 10: GCP GKE Autopilot, Cloud SQL, GCS & Zero-Residual Two-Phase Teardown
1. Show the deployment assets under `infra/terraform/`, `infra/k8s/`, and `infra/scripts/`:
   - **GKE Autopilot** (control plane covered by GCP's \$74.40/mo Free Tier credit for 1 cluster) with Gateway API (`gke-l7-global-external-managed`).
   - **Cloud SQL PostgreSQL** (`edition = "ENTERPRISE"`, Public IP with empty `authorized_networks`) accessed exclusively via **Cloud SQL Auth Proxy sidecar** + Workload Identity—intentionally avoiding the Cloud SQL Private Service Access (PSA) teardown trap.
   - **GCS Media Bucket** with uniform bucket-level access, `force_destroy = true`, and zero-day soft-delete policy.
   - **Estimated POC Cost (`us-central1`):** ~\$50–\$90/mo running 24/7 (~\$1.70–\$3/day ephemeral), dropping to **\$0.00/mo** after teardown.
2. Demonstrate the mandatory **two-phase zero-residual teardown** script (`infra/scripts/teardown.sh`):
   - **Phase 1:** Delete `HTTPRoute`, `Gateway`, `Ingress`, `LoadBalancer` Services, `PVC`, and Namespace; poll until GCP forwarding rules and disks are released (prevents orphaned \$18.25/mo Load Balancers).
   - **Phase 2:** Run `terraform destroy` on `infra/terraform` (local state, no lingering state bucket).

---

## 4. MIT Self-Hosted OSS Payload vs. Payload Enterprise

Grounded in [Payload MIT License](https://github.com/payloadcms/payload/blob/main/LICENSE.md), [Payload Enterprise](https://payloadcms.com/enterprise), [Payload Pricing](https://payloadcms.com/pricing), and [Architecture Research §5.2](./research/payload-cms-poc-architecture.md):

| Capability | MIT Self-Hosted OSS Payload (with our POC extensions) | Payload Enterprise | Business Impact for Decision |
| :--- | :--- | :--- | :--- |
| **Software / Seat License** | **\$0** (MIT license; unlimited users, tenants, locales) | Custom quote (not publicly itemized on `payloadcms.com/pricing`) | Evaluate Enterprise quote against internal engineering maintenance cost |
| **Core CMS, REST/GraphQL, Multi-Tenancy, Localization, GCS, Forms, MCP, Live Preview** | **Included** | Included | 27-to-1 consolidation & developer stack work identically in both |
| **SAML / OIDC Single Sign-On (SSO)** | DIY custom auth strategy & role-mapping code | **Turnkey SSO** with automatic role mapping | Major security/compliance time-saver for corporate IdP (Entra ID / Okta) |
| **Visual Editor** | Iframe Live Preview (edit in sidebar form, preview updates live) | **Direct on-page click-to-edit Visual Editor** | Improves editor onboarding speed across 26 regional teams |
| **Editorial Review & Approval Workflows** | Custom-built OSS workflow (`versions.drafts` + `reviewStatus` + RBAC + Jobs Queue) | **Turnkey Publishing Approval Workflows** | Reduces custom state-machine & UI maintenance burden |
| **Audit / Compliance Logs** | Custom-built append-only `audit-logs` collection + shared hooks | **Turnkey Compliance Audit Logs** | Standardized compliance reporting & retention without in-house maintenance |
| **RBAC & Multi-Tenancy Support** | Built with `@payloadcms/plugin-multi-tenant` + custom role helpers | Dedicated engineering support & SLAs covering production deployments | Lowers risk when scaling from POC roles to complex regional matrices |
| **SLA & Engineering Support** | Community only (GitHub Issues / Discord) | **Dedicated engineering support & SLAs** | Required if the shipping portal is tier-1 mission-critical |
| **Licensing & Upgrade Risk** | Zero vendor lock-in (MIT source code); internal team owns custom workflow/audit/SSO upgrades | Commercial agreement for Enterprise features; dedicated engineering support & SLAs | Recommended hybrid path: ship architecture on OSS standards, license Enterprise add-ons for production governance |

---

## 5. Recommended Approval Path

1. **Approve Architecture:** Proceed with the **1-monorepo, 1-PostgreSQL multi-tenant Payload CMS** architecture replacing the 27 legacy Drupal sites.
2. **Validate with Regional Teams:** Run the seeded POC locally or on ephemeral GCP GKE Autopilot (`infra/scripts/deploy.sh`) with Vietnam (`vn`) and Japan (`jp`) editors, then tear down cleanly (`infra/scripts/teardown.sh`).
3. **Request Payload Enterprise Scoping Quote:** Specifically price **SAML/OIDC SSO**, **Visual Editor**, **turnkey Approval Workflows**, **turnkey Audit Logs**, and **SLA/support** to compare build-vs-buy TCO against maintaining the POC's custom OSS implementations.
