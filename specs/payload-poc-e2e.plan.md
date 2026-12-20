# ONE Global Shipping Portal (`payload-poc`) E2E Test Plan

## Application Overview

The ONE Global Shipping Portal POC consolidates 1 Global corporate portal and 26 Country Local Information portals (27 tenants total) on Next.js 16 App Router, Payload CMS 3.x, PostgreSQL 18, React Aria, and Tailwind CSS v4. It supports 3 independent locales (`en`, `vi`, `ja`) with English fallback, a 6-tab Country Portal workspace, a unified Global + Local Newsroom with strict draft privacy, tenant-scoped dynamic forms (including a 2-step Sales Inquiry wizard), 7-role RBAC with strict four-eyes editorial review and translator locale scoping, immutable append-only Audit Logs with PII redaction, cross-app Live Preview & HMAC-signed on-demand revalidation, and a tenant-scoped Payload MCP server (`POST /api/mcp`).

## Test Scenarios

### 1. Storefront & Navigation

**Seed:** `e2e/seed.spec.ts`

#### 1.1. homepage-quick-ops-and-navigation

**File:** `e2e/tests/storefront/homepage-quick-ops-and-navigation.spec.ts`

**Steps:**

1. Navigate to `/` on the storefront. - expect: Redirects to `/en`. - expect: Hero heading and real maritime hero image render with `naturalWidth > 0`. - expect: Zero console errors and zero uncaught page errors.
2. Inspect the primary navigation bar. - expect: No duplicate link labels or duplicate href targets (`Services`, `Sustainability`, `Local Information`, `Newsroom`, `Contact Us`, `Track Cargo`).
3. Click the `Track Cargo` button in the header. - expect: Focus moves to the `#quick-ops-input` container tracking input.
4. Enter `ONEU9876543` and click `Track Shipment`. - expect: Inline `<output>` status card displays `ONEU9876543`, `In Transit — On Schedule`, `ONE APUS`, and `FP2 Europe Express`. - expect: Clicking `Dismiss` hides the status card.
5. Switch the Quick Operations bar to `Schedules` and click `Find Vessel Schedule`. - expect: Navigates to `/en/services`.
6. Return to `/en`, switch to `Quote`, and click `Request Quote`. - expect: Navigates to `/en/contact-us/contact-our-sales-team`.
7. Inspect the homepage `Online Shipping Forms` band on `/en`. - expect: Renders `Global Shipping Inquiry` and the `Contact Our Sales Team` CTA card (not flat 15 sales fields).
8. Resize viewport to mobile (`375×812`) on `/en`. - expect: No horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`).

### 2. Local Information Portals

**Seed:** `e2e/seed.spec.ts`

#### 2.1. directory-region-filter-and-search

**File:** `e2e/tests/local-information/directory-region-filter-and-search.spec.ts`

**Steps:**

1. Navigate to `/en/local-information`. - expect: All 7 shipping regions (`Africa`, `Asia`, `Europe`, `Latin America`, `Middle East`, `North America`, `Oceania`) are visible. - expect: Header badge reports `26 Country Portals`.
2. Click the `Asia` region filter pill. - expect: Only the `Asia` region section is displayed.
3. Click `All Regions`. - expect: All 7 shipping regions are restored.
4. Search by country name `Vietnam`, then by ISO code `JP`, then by an unmatched string `ZZZZZZ`. - expect: Vietnam and Japan filter accurately; unmatched string displays empty-match messages.
5. Clear search, search `Vietnam`, and click the Vietnam card. - expect: Navigates to `/en/local-information/vn`.

#### 2.2. country-portal-six-tabs-and-deep-links

**File:** `e2e/tests/local-information/country-portal-six-tabs-and-deep-links.spec.ts`

**Steps:**

1. Navigate to `/en/local-information/vn`. - expect: Displays Vietnam hero, `Tenant: vn • Locale: en`, and docked support contacts (`vn.cs@one-poc.example`, `+84 28 3800 0000`).
2. On `Overview`, toggle news scope buttons (`All News`, `Vietnam Local`, `Global`) and `Local Contacts` toggle (`Office List` / `Department Contacts`). - expect: News article list filters accurately and accordion expands under `Department Contacts`.
3. Walk through all 6 tabs (`Overview`, `Import`, `Export`, `Local Charges`, `Local Solutions`, `Resources`) and their segmented sub-toggles. - expect: Expected sections render, including `vn-bl-amendment` under `Resources`.
4. Navigate directly to `/en/local-information/vn/export`. - expect: Opens directly with the `Export` tab selected (`aria-selected="true"`).
5. Navigate to `/en/services` and `/en/sustainability`. - expect: Both corporate pages render their seeded modular shipping blocks.

### 3. Unified Newsroom

**Seed:** `e2e/seed.spec.ts`

#### 3.1. newsroom-filters-detail-and-draft-privacy

**File:** `e2e/tests/newsroom/newsroom-filters-detail-and-draft-privacy.spec.ts`

**Steps:**

1. Navigate to `/en/newsroom`. - expect: Shows `12 articles` and excludes all 3 unpublished drafts (`global-red-sea-routing-draft`, `vn-thc-tariff-adjustment-2027`, `jp-golden-week-operations-draft`).
2. Request unpublished draft URLs directly (`/en/newsroom/global/global-red-sea-routing-draft` and `/en/local-information/vn/news/vn-thc-tariff-adjustment-2027`). - expect: Both return HTTP `404`.
3. Filter using React Aria `Scope` (`Vietnam`) and `Category` selects. - expect: Feed narrows accurately; impossible combination displays empty state with `Reset filters` restoring `12 articles`.
4. Click a published article card. - expect: Article detail page renders heading, badges, loaded featured image (`naturalWidth > 0`), body content, and back link to Newsroom.

### 4. Internationalization & English Fallback

**Seed:** `e2e/seed.spec.ts`

#### 4.1. locale-switching-and-english-fallback

**File:** `e2e/tests/i18n/locale-switching-and-english-fallback.spec.ts`

**Steps:**

1. Open `/en/local-information/jp` and switch `LocaleSwitcher` to `日本語`. - expect: URL changes to `/ja/local-information/jp`, `<html lang="ja" dir="ltr">`, badge reads `Tenant: jp • Locale: ja`.
2. Switch `LocaleSwitcher` to `Tiếng Việt`. - expect: URL changes to `/vi/local-information/jp`, `<html lang="vi">`, tenant remains `jp`.
3. Navigate to `/ja/services`. - expect: Title renders in Japanese (`グローバル定期船サービス`) while untranslated summary/body gracefully falls back to English.
4. Navigate to `/vi/newsroom`. - expect: FP2 service update title renders in Vietnamese while untranslated summary falls back to English.
5. Request unsupported locale `/fr`. - expect: Returns HTTP `404`.

### 5. Contact Us Hub & Dynamic Forms

**Seed:** `e2e/seed.spec.ts`

#### 5.1. contact-us-and-sales-wizard

**File:** `e2e/tests/forms/contact-us-and-sales-wizard.spec.ts`

**Steps:**

1. Navigate to `/en/contact-us`. - expect: Renders `Customer Service` and `Sales` cards plus searchable `Local Offices Directory`. - expect: Searching `Vietnam` shows Vietnam with a `Visit` link to `/en/local-information/vn`.
2. Navigate to `/en/contact-us/contact-our-sales-team` and click `Continue` with empty fields. - expect: Displays Step 1 validation alert and field errors.
3. Select enquiry type, `Vietnam`, Vietnam office, and enquiry details; click `Continue`. - expect: Advances to Step 2 (`Contact Information`).
4. Test empty submit and `Back` button. - expect: Step 2 validation alert renders; `Back` preserves Step 1 values.
5. Complete Step 2 with valid contact info, accept privacy checkbox, and submit. - expect: `POST /api/form-submissions` returns `201` and confirmation displays `Sales enquiry received`.

#### 5.2. vn-bl-amendment-and-tenant-isolation

**File:** `e2e/tests/forms/vn-bl-amendment-and-tenant-isolation.spec.ts`

**Steps:**

1. Navigate to `/en/local-information/vn/resources` and submit empty `vn-bl-amendment`. - expect: Displays React Aria validation alert.
2. Fill valid fields with a unique booking marker and submit. - expect: Confirmation message renders.
3. Query `form-submissions` via REST as `vn-reviewer@one-poc.example` and `jp-reviewer@one-poc.example`. - expect: `vn-reviewer` sees the submission stamped with `tenant = vn`; `jp-reviewer` sees `0` matches.
4. Send an unauthenticated `POST /api/form-submissions` for `vn-bl-amendment` with spoofed `tenant = jpTenantId`. - expect: Server ignores client `tenant` and stamps `tenant = vn`.

### 6. CMS Admin, 7-Role RBAC & Audit Logs

**Seed:** `e2e/seed.spec.ts`

#### 6.1. admin-login-and-multi-tenant-isolation

**File:** `e2e/tests/cms-admin/admin-login-and-multi-tenant-isolation.spec.ts`

**Steps:**

1. Log in at `/admin/login` as `global-admin@one-poc.example`. - expect: Dashboard displays `AdminBanner` (`CMS Active`) and `PendingReviewsWidget` (`All tenants (Global scope)`). - expect: REST totals reflect `27` tenants, `16` pages, `15` news, `8` forms, `10` users.
2. In a fresh browser context, log in at `/admin/login` as `vn-editor@one-poc.example`. - expect: Dashboard displays `PendingReviewsWidget` (`Assigned tenant scope`). - expect: Pages list shows only Vietnam's 3 pages; News list shows only Vietnam's 2 articles; Audit Logs access is denied.

#### 6.2. rbac-four-eyes-editorial-workflow

**File:** `e2e/tests/cms-admin/rbac-four-eyes-editorial-workflow.spec.ts`

**Steps:**

1. As `vn-editor@one-poc.example`, create a temporary draft page (`slug: e2e-workflow-<ts>`) in `vn` and transition `reviewStatus` to `in_review`. - expect: Succeeds as draft; attempts to publish (`_status: 'published'`) or approve (`reviewStatus: 'approved'`) fail with HTTP `403`.
2. As `vn-reviewer@one-poc.example`, attempt to create a page or edit title/body fields. - expect: Blocked with HTTP `403` (strict four-eyes separation).
3. Log in to CMS Admin UI as `vn-reviewer@one-poc.example`, confirm the temporary page appears in `PendingReviewsWidget`, approve and publish it via REST/UI. - expect: `reviewedBy` and `reviewedAt` are stamped; page renders publicly at `/en/local-information/vn/e2e-workflow-<ts>`.
4. As `vn-translator@one-poc.example`, update `vi` localized title, attempt `en`/`ja` updates, structural field (`slug`) change, and publish. - expect: `vi` update succeeds; `en`, `ja`, `slug`, and publish are rejected with HTTP `403`.
5. Clean up the temporary page as `global-admin@one-poc.example`.

#### 6.2b. news-manual-draft-save-locale-publish-and-field-locks

**File:** `e2e/tests/cms-admin/rbac-four-eyes-editorial-workflow.spec.ts`

**Steps:**

1. Log in to CMS Admin as `vn-editor@one-poc.example` and open `/admin/collections/news/create`. - expect: Explicit `Save Draft` button is visible (autosave disabled) and no `Publish` button is shown.
2. Create a temporary draft Vietnam news article (`category: local-notice`) via REST. Log in as `vn-translator@one-poc.example` and open it with `?locale=en`, then `?locale=vi`. - expect: In `en`, both `Slug` and `Title` are disabled; in `vi`, `Title` is enabled while `Slug` remains disabled. Save a draft `vi` translation.
3. Log in as `vn-reviewer@one-poc.example` and open the article with `?locale=en`. - expect: `Title` and `Slug` are disabled (strict four-eyes) and `Publish in English` button is visible.
4. Publish only `en` (`publishSpecificLocale: 'en'`) and visit `/vi/local-information/vn/news/<slug>`. - expect: Renders the published English title (unpublished `vi` draft does not leak).
5. Explicitly publish `vi` (`publishSpecificLocale: 'vi'`) and revisit `/vi/local-information/vn/news/<slug>`. - expect: Renders the published Vietnamese title.
6. Clean up the temporary news article as `global-admin@one-poc.example`.

#### 6.3. audit-logs-immutability-and-redaction

**File:** `e2e/tests/cms-admin/audit-logs-immutability-and-redaction.spec.ts`

**Steps:**

1. Log in as `global-admin@one-poc.example` and navigate to `/admin/collections/audit-logs`. - expect: Entries exist for logins/mutations and no `Create New` action is available.
2. Attempt `POST`, `PATCH`, and `DELETE` against `/api/audit-logs`. - expect: All return HTTP `403`.
3. Inspect `users` login and `form-submissions` audit entries. - expect: Sensitive auth keys (`password`, `salt`, `hash`, `token`, `apiKey`) are stripped; `submissionData` values are redacted to `'[REDACTED]'`.
4. Check `GET /api/audit-logs` as `vn-reviewer@one-poc.example` and `vn-editor@one-poc.example`. - expect: `vn-reviewer` sees only `vn`-scoped logs; `vn-editor` receives HTTP `403`.

### 7. Cross-App Integration (Live Preview, Revalidation & MCP)

**Seed:** `e2e/seed.spec.ts`

#### 7.1. live-preview-and-signed-revalidation

**File:** `e2e/tests/cross-app/live-preview-and-signed-revalidation.spec.ts`

**Steps:**

1. Probe `/api/draft` without secret and with secret but no CMS auth cookie. - expect: Both return HTTP `401`.
2. Create a temporary unpublished draft page in `vn`, log in to CMS Admin as `global-admin@one-poc.example`, open the page, and activate **Live Preview**. - expect: Preview iframe loads the draft from `http://localhost:3100` (not blocked by CSP or 401) and renders the draft title. - expect: `Mobile`, `Tablet`, and `Desktop` breakpoint controls are available.
3. Probe `POST /api/revalidate` unsigned and with invalid signature, then with valid HMAC-SHA256 signature. - expect: Invalid signatures return `401`; valid signature returns `200 { revalidated: true }`.
4. Publish a title update on the temporary page and navigate to its public URL. - expect: Updated title renders immediately without stale cache.
5. Clean up the temporary page as `global-admin@one-poc.example`.

#### 7.2. mcp-tenant-scoped-access

**File:** `e2e/tests/cross-app/mcp-tenant-scoped-access.spec.ts`

**Steps:**

1. Send an unauthenticated `POST /api/mcp`. - expect: Returns HTTP `401`.
2. Create temporary `payload-mcp-api-keys` for `global-admin@one-poc.example` and `vn-editor@one-poc.example`.
3. Invoke `shippingPortalSummary` with each key. - expect: `global-admin` returns `tenantCount: 27`, `totals.pages >= 16`, `totals.news >= 15`. - expect: `vn-editor` returns `tenantCount: 1` (`vn` only), `totals.pages: 3`, `totals.news: 2`.
4. Delete both temporary MCP API keys in `finally`.
