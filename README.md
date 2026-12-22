# Payload CMS Multi-Tenant Shipping Portal POC

Consolidates **1 Global corporate portal + 26 Country Local Information portals** (replacing 27 legacy Drupal sites and databases) into a single TypeScript monorepo powered by **Payload CMS 3.x**, **Next.js 16**, **PostgreSQL 18**, **React Aria**, and **Tailwind CSS v4**.

## Quick Links

- **[Executive Presentation Deck (16 Slides)](https://docs.google.com/presentation/d/1lFbCdzquTOC5Lu8jVktv0ARn-LeL2CJogFi7Z5sVd58/edit)** — Stakeholder business case vs. Drupal on Acquia, live POC screenshots, GCP cost forecast, and Next-Bigger-POC roadmap.
- **[User Guide Manual (PDF)](./docs/ONE-Payload-CMS-User-Guide.pdf)** — Complete illustrated manual for content owners and admins (live URLs, 10 accounts, 7-role RBAC, creating tenants/users/content, publishing workflow, translation workflow, forms, audit logs, and MCP).
- **[Presentation Scenario & Q&A Battlecards (PDF)](./docs/ONE-Presentation-Scenario-and-QA.pdf)** — Presenter-optimized 6-page cockpit with slide-by-slide cues, 6-act live demo script, and 24 Acquia/Drupal, content, security, and TCO Q&A battlecards.
- **[Pre-Demo Self-Testing Checklist](./docs/pre-demo-testing-checklist.md)** — Live HTTPS Cloud Run URLs, 12-area dry-run checklist aligned to the 16-slide deck, and executive Q&A cheat sheet.
- **[Stakeholder Demo Guide & Enterprise Pitch Kit](./docs/stakeholder-demo-and-enterprise-pitch.md)** — Executive summary (27 Drupal sites → 1 Payload monorepo), demo accounts, step-by-step live walkthrough, and MIT OSS vs. Payload Enterprise comparison.
- **[Primary-Source Architecture Research](./docs/research/payload-cms-poc-architecture.md)** — Verified technical decisions, framework trade-offs, and GCP teardown checklist.

## Monorepo Layout

- `apps/cms` — Payload CMS 3.x + Next.js App Router (`:3001`), multi-tenancy, 7-role RBAC with strict four-eyes review and role-locked Admin UI fields, localization (`en`/`vi`/`ja`) with per-locale publishing (`defaultLocalePublishOption: 'active'`) and English fallback, explicit manual **Save Draft** (`autosave: false`), audit logs, form builder, GCS media, and MCP server (`POST /api/mcp`).
- `apps/web` — Public ONE-inspired shipping storefront (`:3000`) consuming Payload via typed `@payloadcms/sdk`, cross-app Live Preview (`/api/draft`), and HMAC-signed on-demand cache revalidation (`/api/revalidate`).
- `packages/payload-types` — Generated end-to-end TypeScript types shared between CMS and storefront.
- `packages/ui` — Accessible React Aria primitives, Tailwind CSS v4 semantic `@theme` tokens, and `cn` utility.
- `e2e/` & `specs/payload-poc-e2e.plan.md` — 13 Playwright E2E tests backed by ephemeral Testcontainers PostgreSQL 18.
- `infra/` — Terraform (`infra/terraform/`) for Google Cloud Run, Artifact Registry, GCS, IAM, and Secret Manager backed by external **Neon PostgreSQL**, plus deploy/teardown scripts (`infra/scripts/`).

## Quickstart

Prerequisites: **Node.js `26.15.1`** (see `.node-version`), standalone **`pnpm@12.30.1`**, and Docker (for PostgreSQL). With [`nbox`](https://github.com/lednhatkhanh/nbox), run `nbox install && nbox doctor` inside the repo root to install and verify the pinned version with zero shell hooks.

```bash
# 1. Configure local environment variables (required for Live Preview & revalidation)
cp apps/cms/.env.example apps/cms/.env
cp apps/web/.env.example apps/web/.env
# Set matching DRAFT_PREVIEW_SECRET and REVALIDATION_SECRET values in both .env files

# 2. Start PostgreSQL 18 and install dependencies
docker compose up -d postgres
pnpm install --frozen-lockfile

# 3. Seed stakeholder demo data (idempotent) and start both apps
pnpm --filter cms seed
pnpm dev
```

_(Schema note: Production runs versioned Drizzle migrations committed at `apps/cms/src/migrations/20261219_033827_initial_schema.ts` via `pnpm --filter cms migrate`. Local development syncs schema automatically via Drizzle `push: true` when `NODE_ENV !== 'production'`. Use `pnpm --filter cms migrate:create` when adding new schema changes.)_

- Payload Admin: `http://localhost:3001/admin`
- Storefront: `http://localhost:3000/en`
- Unified Newsroom: `http://localhost:3000/en/newsroom`
- Local Information Portals: `http://localhost:3000/en/local-information` (e.g., `/en/local-information/vn`, `/ja/local-information/jp`)
- Contact Us Hub: `http://localhost:3000/en/contact-us`
- 2-Step Sales Inquiry Wizard: `http://localhost:3000/en/contact-us/contact-our-sales-team`

See [docs/stakeholder-demo-and-enterprise-pitch.md](./docs/stakeholder-demo-and-enterprise-pitch.md) for seeded demo login accounts and the full walkthrough.

## Verification Commands

```bash
pnpm format:check
pnpm check-types
pnpm lint
pnpm test
pnpm test:e2e
```
