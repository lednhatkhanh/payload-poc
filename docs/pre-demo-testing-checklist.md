# Pre-Demo Self-Testing Checklist

> **Companion to:** [Executive Presentation Deck (16 Slides)](https://docs.google.com/presentation/d/1lFbCdzquTOC5Lu8jVktv0ARn-LeL2CJogFi7Z5sVd58/edit) • [PDF User Guide](./ONE-Payload-CMS-User-Guide.pdf) • [Presentation Scenario & Q&A (PDF)](./ONE-Presentation-Scenario-and-QA.pdf) • [Stakeholder Demo Guide & Enterprise Pitch Kit](./stakeholder-demo-and-enterprise-pitch.md)  
> **Purpose:** Complete end-to-end dry-run checklist to verify every live feature, role boundary, media asset, and talking point **before** presenting the ONE Global Shipping Portal POC (`payload-poc`) to stakeholders.  
> **Current State:** Branch `main` (PR #30 merged) • 7-role RBAC (10 demo accounts), explicit manual **Save Draft** (`autosave: false`), per-locale publishing (`defaultLocalePublishOption: 'active'`) with English fallback, role-locked Admin UI fields, and **13 Playwright E2E tests** in CI • Initial committed migration `apps/cms/src/migrations/20261219_033827_initial_schema.ts` • **10 real maritime media assets** in GCS / seeded locally • **8 tenant-scoped localized forms**.

---

## 1. Quick Reference: Live Cloud Run & Local Fallback URLs

| Surface | Live Demo (`khanhle.space`) | Local Fallback |
| :--- | :--- | :--- |
| **Storefront (EN)** | `https://one.khanhle.space/en` | `http://localhost:3000/en` |
| **Storefront (VI / JA)** | `https://one.khanhle.space/vi` • `/ja` | `http://localhost:3000/vi` • `/ja` |
| **Local Information Directory** | `https://one.khanhle.space/en/local-information` | `http://localhost:3000/en/local-information` |
| **Vietnam Country Portal (6-Tab)** | `https://one.khanhle.space/en/local-information/vn` | `http://localhost:3000/en/local-information/vn` |
| **Japan Country Portal (JA)** | `https://one.khanhle.space/ja/local-information/jp` | `http://localhost:3000/ja/local-information/jp` |
| **Contact Us Hub** | `https://one.khanhle.space/en/contact-us` | `http://localhost:3000/en/contact-us` |
| **2-Step Sales Inquiry Wizard** | `https://one.khanhle.space/en/contact-us/contact-our-sales-team` | `http://localhost:3000/en/contact-us/contact-our-sales-team` |
| **Unified Newsroom** | `https://one.khanhle.space/en/newsroom` | `http://localhost:3000/en/newsroom` |
| **Global Services (JA Fallback Demo)** | `https://one.khanhle.space/ja/services` | `http://localhost:3000/ja/services` |
| **Global Sustainability** | `https://one.khanhle.space/en/sustainability` | `http://localhost:3000/en/sustainability` |
| **Payload CMS Admin** | `https://cms.khanhle.space/admin` | `http://localhost:3001/admin` |
| **Audit Logs** | `https://cms.khanhle.space/admin/collections/audit-logs` | `http://localhost:3001/admin/collections/audit-logs` |
| **Payload MCP Endpoint** | `https://cms.khanhle.space/api/mcp` | `http://localhost:3001/api/mcp` |
| **Health Checks** | `.../api/health` (both `web` and `cms`) | `http://localhost:3000/api/health` • `:3001/api/health` |

---

## 2. T-30 Min Pre-Flight Checks

### Live Cloud Run & Neon Health & Browser Setup
- [ ] Storefront and CMS health checks return HTTP `200`:
  ```bash
  curl -fsS -o /dev/null -w "web: %{http_code}\n" https://one.khanhle.space/api/health
  curl -fsS -o /dev/null -w "cms: %{http_code}\n" https://cms.khanhle.space/api/health
  ```
- [ ] Cloud Run services are healthy (optional if you have `gcloud` configured):
  ```bash
  gcloud run services list --project=payload-cms-demo-513015 --region=asia-southeast1
  ```
- [ ] Verify GCS media assets load cleanly (open `/en` and `/en/newsroom`, confirm zero broken images and DevTools Network tab shows `200` from `https://storage.googleapis.com/payload-poc-poc-media-cdc1601f/media/...`).
- [ ] Confirm browser DevTools Console has **0 runtime errors** and **0 hydration mismatches** on `/en`, `/en/local-information/vn`, and `/en/newsroom`.
- [ ] Pre-open **two separate browser windows/profiles** to avoid live login/logout friction:
  - **Window A (Normal):** Logged into CMS Admin as `global-admin@one-poc.example` + tabs for `/en`, `/en/local-information`, `/en/newsroom`, `/ja/services`.
  - **Window B (Incognito):** Logged into CMS Admin as `vn-editor@one-poc.example` (ready to demonstrate multi-tenant isolation & `403` publish block side by side).
- [ ] Turn on Do Not Disturb, bump browser zoom to `110%` if presenting on a projector, and keep terminal open with `jq` ready for the MCP `curl` demo.

### Local Fallback Prep (In Case Conference Wi-Fi Drops)
- [ ] Confirm local Node runtime via `nbox doctor` (expected Node `>=26.13.1`, `pnpm@12.30.1`).
- [ ] Verify PostgreSQL 18 starts and seed data is loaded idempotently:
  ```bash
  docker compose up -d postgres
  pnpm --filter cms seed
  ```
- [ ] Start local dev servers (only if using local fallback):
  ```bash
  pnpm dev
  ```
- [ ] Confirm `apps/cms/.env` and `apps/web/.env` have **matching** `DRAFT_PREVIEW_SECRET` and `REVALIDATION_SECRET` values (required for Live Preview & HMAC cache invalidation).
- [ ] Optional automated pre-flight (runs Vitest + Playwright E2E against ephemeral Testcontainers PostgreSQL 18):
  ```bash
  pnpm test
  pnpm test:e2e
  ```

---

## 3. Seeded Demo Accounts (Quick Reference)

Default password for all POC accounts: **`OnePocDemo!2026`** (overridable via `DEMO_USER_PASSWORD`).

| Role | Email | Tenant Scope | Locales | What to Verify |
| :--- | :--- | :--- | :--- | :--- |
| **Global Admin** | `global-admin@one-poc.example` | All 27 tenants | All | Full CRUD, 27 tenants, 16 pages, 15 news, 10 media, 8 forms, all Audit Logs, global MCP key |
| **Global Editor** | `global-editor@one-poc.example` | All 27 tenants | All | Draft authoring across all tenants; delete unpublished drafts only; **blocked (`403`)** from publishing |
| **Global Reviewer** | `global-reviewer@one-poc.example` | All 27 tenants | Review only | Strict four-eyes review/approve/publish across regions; Audit Logs & Form Submissions; **cannot create/edit content** |
| **Global Translator** | `global-translator@one-poc.example` | All 27 tenants | `vi`, `ja` | Localized fields only across all tenants; **blocked (`403`)** on `en`, structural fields, create/delete, publish |
| **Country Reviewer (VN)** | `vn-reviewer@one-poc.example` | `vn` only | Review only | Approve/publish `vn` docs, `vn`-only Audit Logs & Form Submissions; strict four-eyes |
| **Country Editor (VN)** | `vn-editor@one-poc.example` | `vn` only | All | Only 3 pages, 2 news, 1 form; can submit `in_review`; **blocked (`403`)** from publishing; no Audit Log access |
| **Country Translator (VN)** | `vn-translator@one-poc.example` | `vn` only | `vi` | Localized fields only in `vi` on `vn`; **blocked (`403`)** on `en`/`ja` and other tenants |
| **Country Reviewer (JP)** | `jp-reviewer@one-poc.example` | `jp` only | Review only | Approve/publish `jp` docs, `jp`-only Audit Logs & Form Submissions; **cannot see** `vn` submissions |
| **Country Editor (JP)** | `jp-editor@one-poc.example` | `jp` only | All | Only `jp` docs; blocked from publishing or viewing other countries |
| **Country Translator (JP)** | `jp-translator@one-poc.example` | `jp` only | `ja` | Localized fields only in `ja` on `jp`; **blocked (`403`)** on `en`/`vi` and other tenants |

---

## 4. Feature-by-Feature Self-Test Checklist (12 Areas)

### Test 1: Homepage, Real Photography & Quick Operations (Slide 6)
- [ ] Open `https://one.khanhle.space/en` and verify the Maritime Editorial theme renders cleanly (`#0B192C` deep navy utility bar/footer, `#BD0E72` ONE magenta primary buttons, `#F6F8FB` mist background).
- [ ] Verify the hero banner shows real maritime fleet photography (not placeholder/cartoon SVGs) with readable text contrast.
- [ ] Verify the primary navigation has **no duplicate links** and clicking **Track Cargo** scrolls to and focuses the Quick Operations bar.
- [ ] Test the interactive floating Quick Operations bar: enter a container number (e.g., `ONEU9876543`) and click **Track Shipment** to inspect the inline sample tracking status card; test **Schedules** → `/services` and **Quote** / **Book** → `/contact-us/contact-our-sales-team`.
- [ ] Verify the homepage forms band renders `Global Shipping Inquiry` paired with a clean **Contact Our Sales Team** CTA card launching the 2-step wizard (rather than rendering all 15 sales fields flat).
- [ ] Confirm responsive layout at desktop (`1440px`), tablet (`768px`), and mobile (`375px`) — no horizontal overflow.
- [ ] Verify images load with Sharp responsive `srcSet` variants (`thumbnail`/`card`/`hero`) and clean focal-point cropping.

### Test 2: Local Information 7-Region Directory (Slides 5 & 6)
- [ ] Open `/en/local-information` and confirm all **7 shipping regions** are represented (`Africa`, `Asia`, `Europe`, `Latin America`, `Middle East`, `North America`, `Oceania`).
- [ ] Confirm all **26 country portals** are listed and discoverable (excluding `global`, which is corporate root).
- [ ] Test region filtering and country search (e.g., search `Vietnam` → navigates to `/en/local-information/vn`; search `Japan` → `/en/local-information/jp`).
- [ ] Spot-check at least one additional seeded portal (`sg`, `us`, `de`, `br`, `ae`, `za`, or `au`).

### Test 3: 6-Tab Country Portals & All 7 Modular Shipping Blocks (Slides 7 & 14)
- [ ] Visit `/en`, `/en/services`, and `/en/sustainability` to verify global corporate blocks (`hero`, `serviceGrid`, `advisoryBanner`, `schedulesCutoffs`, `richContent`).
- [ ] Visit `/en/local-information/vn` and `/en/local-information/jp` to verify the **6-tab Country Portal** experience (`Overview`, `Import`, `Export`, `Local Charges`, `Local Solutions`, `Resources`) plus deep-link tab routes (e.g., `/en/local-information/vn/export`).
- [ ] Verify country blocks (`localOffices`, `schedulesCutoffs`, `localChargesTariffs`, `advisoryBanner`, and **embedded Lexical blocks** inside rich text) and toggle the **Local / Global / All** news scope filter on the Overview tab.
- [ ] Confirm schema consistency: all 7 reusable shipping blocks render with matching typography, spacing, and accessible markup across countries.

### Test 4: Unified Global & Local Newsroom & Draft Privacy (Slide 8)
- [ ] Open `/en/newsroom` and verify the count shows **12 published articles** across all 7 shipping regions.
- [ ] Confirm the **3 unpublished drafts do NOT appear** on the public newsroom:
  - `global-red-sea-routing-draft` (`draft`)
  - `vn-thc-tariff-adjustment-2027` (`in_review`)
  - `jp-golden-week-operations-draft` (`changes_requested`)
- [ ] Verify **all 5 categories** work in the React Aria Category filter (`advisory`, `service-update`, `press-release`, `local-notice`, `sustainability`).
- [ ] Verify the **Scope** filter toggles between Global & Local, Global-only, and country-specific updates.
- [ ] Open `/en/local-information/vn` and verify `vn-cat-lai-export-cutoff-update` appears in Vietnam's scoped local news section.
- [ ] Click into an article detail page to verify full content, metadata, real `featuredImage`, and back navigation.

### Test 5: Multilingual Switching, Per-Locale Publishing & Graceful English Fallback (Slide 7)
- [ ] Switch languages using the header `LocaleSwitcher` across `/en`, `/vi`, and `/ja` and verify UI chrome updates cleanly.
- [ ] Open **`/ja/local-information/jp`**: confirm language (`ja`, ISO 639-1) is strictly independent of country tenant slug (`jp`, ISO 3166-1).
- [ ] Open **`/ja/services`**: confirm the title renders in Japanese (**`グローバル定期船サービス`**) while intentionally untranslated `summary`/body fields **gracefully fall back to English (`en`)**.
- [ ] Open **`/vi/newsroom`**: confirm the FP2 service update title renders in Vietnamese while its untranslated `summary` falls back to English.
- [ ] Confirm per-locale publish isolation: publishing English (**Publish in English**) keeps unpublished `vi` drafts private while `/vi/...` falls back to published English until `vi` is explicitly published.

### Test 6: Multi-Tenant Admin Isolation & Counts (Slide 5)
- [ ] Sign in to CMS Admin as **`global-admin@one-poc.example`** (Window A) and verify exact counts:
  - **27** Tenants (1 `global` + 26 countries)
  - **16** Pages
  - **15** News articles (12 published + 3 non-published drafts)
  - **10** Media assets (real maritime photos in GCS)
  - **8** Forms (`global-inquiry`, `contact-our-sales-team`, `vn-bl-amendment`, `jp-bl-amendment`, `sg-local-feedback`, `de-equipment-release`, `us-bl-amendment`, `us-customer-inquiry`)
  - **10** Demo Users
- [ ] Sign in as **`vn-editor@one-poc.example`** (Window B) and verify **only Vietnam (`vn`)** records appear:
  - **3** Pages (`home`, `terminal-guide`, `tet-holiday-cutoffs-2027`)
  - **2** News articles (`vn-cat-lai-export-cutoff-update`, `vn-thc-tariff-adjustment-2027`)
  - **1** Form (`vn-bl-amendment`)
  - Zero visibility into `global`, `jp`, `sg`, `de`, etc.
- [ ] Optionally sign in as `jp-editor@one-poc.example` to confirm Japan-only isolation.

### Test 7: Editorial Review Workflow, Explicit Drafts, Field Locks & Per-Locale Publish (Slide 9)
- [ ] As **`global-admin`** or **`vn-reviewer`**, inspect the Dashboard **`PendingReviewsWidget`** (`beforeDashboard` widget) and confirm pending items are surfaced.
- [ ] As **`vn-editor`**, open `/admin/collections/news/create` and confirm the explicit **Save Draft** button appears (autosave is disabled; no Publish button). Open **`Cat Lai & CMIT Terminal Guide`** (`slug: terminal-guide`, `reviewStatus: in_review`) and **`Lunar New Year 2027 Export Cut-offs`** (`slug: tet-holiday-cutoffs-2027`, `reviewStatus: changes_requested`, note reviewer feedback about Hai Phong Lach Huyen terminal closing times).
- [ ] Attempt to set `_status: published` or `reviewStatus: approved` as **`vn-editor`** — confirm it is **blocked server-side with `403`**.
- [ ] As **`vn-translator`**, open a Vietnam News article in **English** and confirm `Slug` and `Title` are disabled; switch Locale to **Tiếng Việt** and confirm `Title` is enabled while `Slug` stays disabled.
- [ ] As **`vn-reviewer`** or **`global-reviewer`**, confirm content fields (`Title`, `Slug`) are disabled/locked (strict four-eyes) while `reviewNotes` and **Publish in English** (`defaultLocalePublishOption: 'active'`) are available. Test approving/publishing `terminal-guide` **or** scheduling a future publish time (remember to **revert** it back to `in_review` / unpublished draft after your rehearsal — see Test 12!).
- [ ] Confirm `reviewedBy` and `reviewedAt` are stamped automatically and a `notifyEditorialReview` job is queued in Payload's Jobs Queue.

### Test 8: Cross-App Live Preview & Signed On-Demand Revalidation (Slide 9)
- [ ] As `global-admin` or `vn-reviewer`, open `vn/home` (or `global/home`) and click **Live Preview**.
- [ ] Verify the storefront loads inside the CMS Admin iframe (CSP `frame-ancestors` allows it) via `/api/draft`.
- [ ] Toggle between all 3 configured breakpoints: **Mobile (`375×667`)**, **Tablet (`768×1024`)**, and **Desktop (`1440×900`)**.
- [ ] Edit a draft title/summary in the sidebar without publishing and confirm the preview iframe refreshes live via `<RefreshRouteOnSave />`.
- [ ] Publish a tiny reversible edit (e.g., append `[Preview Check]` to a non-hero summary) and verify the public storefront updates immediately via HMAC-SHA256 `X-Revalidation-Signature` webhook (`apps/web/src/app/api/revalidate`). **Revert the text immediately afterward.**

### Test 9: Tenant-Scoped Dynamic Forms, Contact Us Hub & Anti-Spoofing (Slides 6 & 14)
- [ ] Confirm all **8 seeded forms** exist and localized labels render properly:
  - Multilingual: `global-inquiry` (`en`/`vi`/`ja`), `vn-bl-amendment` (`en`/`vi`), `jp-bl-amendment` (`en`/`ja`)
  - Global Sales & English examples: `contact-our-sales-team`, `sg-local-feedback`, `de-equipment-release`, `us-bl-amendment`, `us-customer-inquiry`
- [ ] Open `/en/contact-us` to verify Customer Service vs. Sales routing cards and the searchable Local Offices directory, then click through to **`/en/contact-us/contact-our-sales-team`** to walk through the **2-step Sales Team inquiry wizard** (`How can we help?` → `Contact Information`).
- [ ] Submit a test B/L amendment via **`vn-bl-amendment`** on the Vietnam portal and confirm React Aria client/server validation works.
- [ ] Inspect **Form Submissions** as **`vn-reviewer@one-poc.example`** (or `global-admin`) and verify the new submission is stamped with **`tenant = vn`** (derived server-side via `stampSubmissionTenantFromForm`, not trusted from the client payload).
- [ ] Sign in as **`jp-reviewer@one-poc.example`** and confirm Vietnam's submission is **completely hidden**.

### Test 10: Immutable Append-Only Audit Logs & Redaction (Slide 9)
- [ ] As **`global-admin@one-poc.example`**, open `/admin/collections/audit-logs`.
- [ ] Confirm entries exist for recent logins and document mutations (`users`, `pages`, `news`, `forms`, `form-submissions`, `media`, `tenants`).
- [ ] Open a `users` login/mutation entry and confirm sensitive keys (`password`, `salt`, `hash`, `token`, `apiKey`) are **stripped/omitted** from `metadata`.
- [ ] Open the `form-submissions` audit entry from Test 9 and confirm `submissionData` PII values are replaced with **`'[REDACTED]'`**.
- [ ] Confirm **Create**, **Edit**, and **Delete** controls are absent / denied (`create: false`, `update: false`, `delete: false`).
- [ ] Verify **`vn-reviewer@one-poc.example`** sees **only `vn` Audit Logs**, and **`vn-editor@one-poc.example`** is **denied access** to Audit Logs entirely.

### Test 11: Tenant-Scoped Payload MCP Server (`POST /api/mcp`) (Slide 10)
- [ ] **Pre-create keys first:** Zero MCP API keys are seeded by default on Cloud Run. Under **MCP → API Keys** in Payload Admin, create one API key for **`global-admin@one-poc.example`** and one API key for **`vn-editor@one-poc.example`**. *(Store keys temporarily in shell variables; never commit them or show raw keys in slides!)*
- [ ] Test **Global Admin** key against the live endpoint:
  ```bash
  export GLOBAL_MCP_KEY="<paste-global-admin-key>"
  curl -sS -X POST https://cms.khanhle.space/api/mcp \
    -H 'Content-Type: application/json' \
    -H 'Accept: application/json, text/event-stream' \
    -H "Authorization: users API-Key ${GLOBAL_MCP_KEY}" \
    -d '{
      "jsonrpc": "2.0",
      "id": 1,
      "method": "tools/call",
      "params": {
        "name": "shippingPortalSummary",
        "arguments": { "locale": "en" }
      }
    }' | jq .
  ```
  - [ ] Confirm response shows **`tenantCount: 27`**, **`pages: 16`**, **`news: 15`**.
- [ ] Test **Vietnam Editor** key:
  ```bash
  export VN_EDITOR_MCP_KEY="<paste-vn-editor-key>"
  curl -sS -X POST https://cms.khanhle.space/api/mcp \
    -H 'Content-Type: application/json' \
    -H 'Accept: application/json, text/event-stream' \
    -H "Authorization: users API-Key ${VN_EDITOR_MCP_KEY}" \
    -d '{
      "jsonrpc": "2.0",
      "id": 1,
      "method": "tools/call",
      "params": {
        "name": "shippingPortalSummary",
        "arguments": { "locale": "en" }
      }
    }' | jq .
  ```
  - [ ] Confirm response shows **only `tenantCount: 1` (`vn`)**, **`pages: 3`**, **`news: 2`** (`overrideAuth` + `overrideAccess: false`).
- [ ] Optional: swap `https://cms.khanhle.space/api/mcp` for `http://localhost:3001/api/mcp` if testing local fallback.

### Test 12: Rehearsal Cleanup & Post-Demo Teardown (Slides 11 & 12)
- [ ] **Before the live demo:** Revert any rehearsal changes:
  - Restore `vn/terminal-guide` back to `_status: draft` / `reviewStatus: in_review` if you published it during Test 7.
  - Undo any temporary `[Preview Check]` text edit from Test 8.
  - Note: re-running `pnpm --filter cms seed` is idempotent and sends zero outbound webhooks.
- [ ] **T-5 min warm-up:** Cloud Run (`min_instance_count = 0`) and Neon PostgreSQL scale to zero when idle. Curl both `/api/health` endpoints and `/en` before stakeholders join.
- [ ] **After the stakeholder demo window ends** (when ready to destroy GCP resources):
  ```bash
  ./infra/scripts/teardown.sh
  ```
  - Runs `terraform destroy` on `infra/terraform` (Cloud Run services, Artifact Registry, GCS bucket, IAM service accounts, Secret Manager secrets) and lists remaining resources.
  - Remember to pause or delete the external **Neon PostgreSQL** project separately if no longer needed.

---

## 5. Known Visual Watch-Outs & Presenter Notes

Flagged ahead of time so nothing catches you off guard during the live walkthrough:

1. **Live Preview routes:** Works natively across `cms.khanhle.space` ↔ `one.khanhle.space` on subpages and news detail routes (e.g., `/en/services`, `/en/local-information/vn/terminal-guide`, `ae-jebel-ali-transit-enhancement`). Draft mode is not yet wired on `home`.
2. **Header logo on global storefront vs. slide deck:** The slide deck uses the official ONE SVG logo (`logo.8b5ca3fe.svg`), while the global portal header shows the seeded ship thumbnail (`one-global-brand-mark-13.png`). The Vietnam portal displays the crisp magenta `ONE` mark.
3. **Database migrations vs. local push:** Production runs versioned Drizzle migrations committed at `apps/cms/src/migrations/20261219_033827_initial_schema.ts`. Local dev (`NODE_ENV !== 'production'`) uses Drizzle `push: true`.
4. **Local `pnpm build` inside sandboxed terminals:** If running Next.js builds inside strict OS sandboxes that block loopback TCP, Turbopack PostCSS child processes can hit `connect EPERM 127.0.0.1` (not an `nbox` bug — it builds cleanly in CI and Docker).

### Quick Executive Q&A Cheat Sheet

| Likely Question | Concise Answer |
| :--- | :--- |
| **"Why leave Drupal on Acquia?"** | 27 databases, Site Factory config drift, paid Content Hub sync jobs, and Acquia AWS hosting markups multiply cost and IT bottlenecks. Payload consolidates into 1 PostgreSQL 18 DB on ONE's own GCP with 1 Git-controlled schema and 1 CI/CD migration. |
| **"Is the POC free in production?"** | Yes — MIT OSS Payload is **\$0** license cost with unlimited users/tenants/locales. We recommend evaluating **Payload Enterprise** selectively for turnkey SAML/OIDC SSO, click-to-edit Visual Editor, Approval Workflows, Compliance Audit Logs, and SLAs. |
| **"How do we guarantee 99.95% uptime across 27 portals?"** | Multi-zone **GKE Autopilot** (stateless auto-scaling web & CMS pods) + **HA Cloud SQL PostgreSQL 18** (failover + PITR) + **GCS bucket + Cloud CDN** behind **Cloud Armor WAF** (~**\$800–900/mo** on ONE's GCP). |
| **"Is the MCP server safe for AI agents?"** | Yes — `POST /api/mcp` runs with `overrideAuth` + `overrideAccess: false`, meaning every AI query and write inherits the exact multi-tenant RBAC of the authenticated user's API key (zero cross-tenant leakage). |
| **"How do we migrate 27 sites without downtime?"** | Phased regional waves with dual-run UAT, repeatable ETL scripts, complete 301 SEO redirects, and zero-downtime DNS cutover — no big-bang switch. |
