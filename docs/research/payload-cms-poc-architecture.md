# Payload CMS Shipping Company POC — Primary-Source Architecture Research

> **Research Date:** December 18, 2026  
> **Target:** Self-hosted Payload CMS + separate Next.js frontend in a Turborepo monorepo, replacing 27 Drupal sites (1 Global + 26 Countries) for a container shipping company inspired by [ONE Line](https://www.one-line.com/en), deployed to GCP (GKE + Cloud SQL + GCS) with clean Terraform teardown.  
> **Methodology:** Verified against official documentation, official GitHub repositories, IANA/BCP 47 standards, and Terraform Registry specs. Where sandbox egress restrictions prevented direct live CSS/DOM inspection (e.g., live `one-line.com` font-family declarations) or minor release-tag `package.json` diffs, gaps are explicitly noted rather than guessed.

---

## 1. Executive Summary & Critical Findings

Before scaffolding the POC, six primary-source checks resolve potential traps in the proposed stack:

1. **Use `ja`, NOT `jp`, for the Japanese locale:** `ja` is the [ISO 639-1 / IANA BCP 47](https://www.rfc-editor.org/info/bcp47) language tag required by HTML `lang`, Google `hreflang`, JavaScript `Intl`, and React Aria `I18nProvider`. `jp` is an ISO 3166-1 *country* code ([Google Search Central](https://developers.google.com/search/docs/specialty/international/localized-versions)). Keep **language (`en`, `vi`, `ja`)** orthogonal from **country tenant slug (`jp`, `vn`, `us`, `global`)**, e.g. `/ja/local-information/jp`.
2. **Rust React Compiler reality check:** Upstream React merged a Rust port in [`facebook/react#36173`](https://github.com/facebook/react/pull/36173), and Next.js 16 provides `experimental.turbopackRustReactCompiler: true` ([Next.js docs](https://github.com/vercel/next.js/blob/canary/docs/01-app/03-api-reference/05-config/01-next-config-js/turbopackRustReactCompiler.mdx)), which runs natively in Turbopack without `babel-plugin-react-compiler`. However, it is still **experimental**; standard `reactCompiler: true` uses Babel gated by SWC so Babel only runs on JSX/Hook files ([Next.js docs](https://github.com/vercel/next.js/blob/canary/docs/01-app/03-api-reference/05-config/01-next-config-js/reactCompiler.mdx)).
3. **`@shadcn/lint` works natively with `oxlint` (no ESLint needed):** [`shadcn-ui/lint`](https://github.com/shadcn-ui/lint) (`@shadcn/lint`) natively supports Oxlint `>= 1.80` via `jsPlugins` in `.oxlintrc.json` / `oxlint.config.mts`, with zero ESLint dependency required for React `.tsx`/`.ts`.
4. **Explicit `.ts`/`.tsx` extensions require `"moduleResolution": "bundler"` + `"noEmit": true`:** Use `"allowImportingTsExtensions": true` with `"noEmit": true` and JIT internal workspace packages (`"exports"` pointing to `./src/*.ts`). Avoid `"moduleResolution": "nodenext"`, which forces `.js` extensions and causes friction with Turbopack and `drizzle-kit` ([TypeScript docs](https://github.com/microsoft/typeScript-website/blob/v2/packages/documentation/copy/en/modules-reference/guides/Choosing%20Compiler%20Options.md), [`drizzle-orm#1561`](https://github.com/drizzle-team/drizzle-orm/issues/1561)). Also note Node.js 26 native type stripping explicitly rejects `.tsx` files—use `tsx` / `payload run` / Next.js for `.tsx` ([Node.js TypeScript docs](https://nodejs.org/api/typescript.html)).
5. **Tailwind CSS v4 in Payload Admin requires layer ordering or omitted Preflight:** Payload's Admin UI (`@payloadcms/ui`) wraps styles in `@layer payload-default` ([Payload Customizing CSS](https://github.com/payloadcms/payload/blob/main/docs/admin/customizing-css.mdx)). Blindly importing `@import "tailwindcss";` in `apps/cms/src/app/(payload)/custom.css` injects Tailwind Preflight (`base` layer) and breaks Payload inputs, tables, and buttons. Either omit `tailwindcss/preflight.css` or scope it under a wrapper class ([Tailwind v4 Preflight docs](https://tailwindcss.com/docs/preflight#disabling-preflight)).
6. **Avoid Cloud SQL Private Service Access (PSA) for ephemeral GCP POCs:** Terraform's `google_service_networking_connection` (PSA) has a notorious GCP teardown trap where Cloud SQL producer retention blocks VPC peering and VPC deletion ([Terraform Registry](https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/service_networking_connection)). Use **Cloud SQL Auth Proxy sidecar over Public IP with empty `authorized_networks`** (TLS 1.3 + IAM auth via Workload Identity) for `$0` extra networking cost and fast, reliable `terraform destroy`. Also set `edition = "ENTERPRISE"` explicitly on Postgres 16+ so shared-core tiers (`db-f1-micro`/`db-g1-small`) are accepted ([Terraform `google_sql_database_instance`](https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/sql_database_instance)).

---

## 2. Monorepo, Runtime & Tooling Stack

### 2.1 Node.js 26, `.node-version`, pnpm, and Turborepo

| Tool | Current Status (Dec 2026) | Key Configuration & Compatibility Notes | Primary Sources |
| :--- | :--- | :--- | :--- |
| **Node.js 26 ("Lithium")** | **Active LTS** (`v26.13.0+`, Active LTS since Oct 28, 2026; EOL Apr 30, 2029) | Put `26.13.1` (or `26`) in root `.node-version`. Payload `main` plugin/template docs target `"^24.22.3 \|\| >=26.13.1"`; Next.js `16.5.3` requires `>=20.9.0`. Verify exact `engines.node` in the pinned `payload@3.96.0` release. | [Node.js Releases](https://github.com/nodejs/Release), [Node.js Previous Releases](https://nodejs.org/en/about/previous-releases), [Next.js `package.json`](https://github.com/vercel/next.js/blob/canary/packages/next/package.json), [Payload Plugin Dev](https://github.com/payloadcms/payload/blob/main/packages/payload/skills/payload/reference/PLUGIN-DEVELOPMENT.md) |
| **`sharp` (Native Image Dep)** | Node-API v9 (`>=20.9.0`) | ABI-stable across Node 26 via prebuilt `@img/sharp-*` binaries. When installing on macOS for Linux/GKE Docker builds, configure `supportedArchitectures` in `pnpm-workspace.yaml` or install inside Docker. *(Payload 3.x installs `sharp` directly; 4.0 beta moves it to `@payloadcms/transformer-sharp`.)* | [sharp Install Docs](https://sharp.pixelplumbing.com/install/), [Payload v4 Migration](https://github.com/payloadcms/payload/blob/main/docs/migration-guide/v4.mdx) |
| **pnpm** | **`12.30.1`** | `.node-version` shim support added in `v12.7.0` (`devEngines.runtime` > `.node-version` > `.nvmrc`). **pnpm 11/12 breaking changes:** `managePackageManagerVersions` / `packageManagerStrict` replaced by `pmOnFail`; `useNodeVersion` moved to `package.json#devEngines.runtime`; workspace/build settings (`allowBuilds`, `nodeVersion`, `engineStrict`) live in `pnpm-workspace.yaml`. | [pnpm Releases](https://github.com/pnpm/pnpm/releases), [pnpm Global Packages](https://github.com/pnpm/pnpm/blob/v12.8.2/pnpm/docs/global-packages.md), [pnpm 11 Migration](https://github.com/pnpm/pnpm.io/blob/main/docs/migration.md) |
| **Turborepo** | **`2.11.17`** | Uses `turbo.json` v2 `"tasks"` (replacing `"pipeline"`). Define `apps/*` and `packages/*` in `pnpm-workspace.yaml` (nested globs like `apps/**` are unsupported). Wire `generate:types` as a task dependency before `check-types` / `build`. | [Turborepo Config](https://github.com/vercel/turborepo/blob/main/apps/docs/content/docs/reference/configuration.mdx), [Turborepo Structuring](https://github.com/vercel/turborepo/blob/main/apps/docs/content/docs/crafting-your-repository/structuring-a-repository.mdx) |

### 2.2 Separate Next.js Frontend (`apps/web`) + Payload CMS (`apps/cms`) with End-to-End Type Safety

Payload 3.x runs inside its own Next.js App Router application (`apps/cms`) via `withPayload` from `@payloadcms/next/withPayload` ([Payload Installation](https://github.com/payloadcms/payload/blob/main/docs/getting-started/installation.mdx)). Keeping `apps/web` as a completely separate Next.js app (with **no** `@payloadcms/db-postgres` or `payload` server runtime) allows independent scaling on GKE and clean separation of public storefront vs. CMS admin/API.

#### Recommended Type-Safe Integration Pattern
1. **Shared Types Package (`packages/payload-types`):**
   - Configure `typescript.outputFile` in `apps/cms/src/payload.config.ts` to emit directly into `packages/payload-types/src/payload-types.ts` ([Payload Generating Types](https://github.com/payloadcms/payload/blob/main/docs/typescript/generating-types.mdx)).
   - Re-export `Config` and generated collection/global interfaces (`Page`, `News`, `Tenant`, `Media`, `Form`, etc.) from `packages/payload-types`.
2. **Official Typed Client (`@payloadcms/sdk`) in `apps/web`:**
   - Instantiate `new PayloadSDK<Config>({ baseURL })` from `@payloadcms/sdk` ([Payload SDK README](https://github.com/payloadcms/payload/blob/main/packages/sdk/README.md), [REST API Overview](https://github.com/payloadcms/payload/blob/main/docs/rest-api/overview.mdx)).
   - Provides full type inference for `find`, `findByID`, `count`, `create`, `update`, `delete`, `findGlobal`, `login`, `me`, `select`, `populate`, `where`, and `draft`.
   - **Caveat:** `@payloadcms/sdk` is officially marked **beta** ("may be subject to change in minor versions updates prior to being stable"). Wrap SDK calls in a thin `apps/web/src/lib/cms.ts` client layer.
3. **API Transport Trade-offs:**
   - **REST via `@payloadcms/sdk` (Recommended):** Works across separate GKE Services (internal K8s DNS `http://cms-service:3000/api` on server, public URL in browser), supports HTTP `GET` caching and custom `fetch` with Next.js `next: { tags: [...] }`, and preserves full type safety without GraphQL codegen.
   - **Local API (`getPayload`):** Fastest (direct Drizzle/Postgres), but **breaks independent GKE deployment** if imported into `apps/web` (would bundle Payload + Postgres pool into `apps/web`). Keep Local API exclusively inside `apps/cms` (hooks, seeds, integration tests).
   - **GraphQL (`/api/graphql`):** Uses `POST` (harder to HTTP-cache) and requires separate GraphQL codegen (`gql.tada` / GraphQL Codegen) rather than `@payloadcms/sdk` ([Payload Concepts](https://github.com/payloadcms/payload/blob/main/docs/getting-started/concepts.mdx)).
4. **Split-App Caching & Revalidation Gotcha:**
   - Payload's `templates/website` calls `revalidateTag()` directly in `afterChange` hooks ([Payload `revalidatePost.ts`](https://github.com/payloadcms/payload/blob/main/templates/website/src/collections/Posts/hooks/revalidatePost.ts)). In a split-app setup, calling `revalidateTag()` in `apps/cms` **does not invalidate `apps/web`'s cache**.
   - **Required design:** `apps/cms` `afterChange`/`afterDelete` hooks (skipping draft autosaves when `doc._status !== 'published'`) must send a signed HTTP POST webhook to `apps/web/src/app/api/revalidate/route.ts`, which calls `revalidateTag(tag, 'max')` / `revalidatePath(path)` ([Next.js `revalidateTag`](https://github.com/vercel/next.js/blob/canary/docs/01-app/03-api-reference/04-functions/revalidateTag.mdx)). If scaling `apps/web` to multiple GKE pods, configure a shared Next.js `cacheHandler` (e.g., Redis) so invalidation reaches all replicas.

### 2.3 Explicit `.ts`/`.tsx` Import Extensions

- **Recommended `tsconfig.json` baseline:**
  ```json
  {
    "compilerOptions": {
      "target": "ES2023",
      "module": "esnext",
      "moduleResolution": "bundler",
      "allowImportingTsExtensions": true,
      "noEmit": true,
      "verbatimModuleSyntax": true,
      "strict": true
    }
  }
  ```
  - `"allowImportingTsExtensions": true` requires `"noEmit": true` (or `"emitDeclarationOnly": true`) ([TypeScript Compiler Options](https://github.com/microsoft/typeScript-website/blob/v2/packages/documentation/copy/en/project-config/Compiler%20Options.md)).
  - Use **JIT internal workspace packages** (`"exports": { ".": "./src/index.ts" }`) rather than `tsc`-compiled packages; Next.js Turbopack automatically transpiles workspace packages ([Turborepo Internal Packages](https://github.com/vercel/turborepo/blob/main/apps/docs/content/docs/core-concepts/internal-packages.mdx), [Next.js `transpilePackages`](https://github.com/vercel/next.js/blob/canary/docs/01-app/03-api-reference/05-config/01-next-config-js/transpilePackages.mdx)). *(If you ever publish compiled JS packages via `tsc`, TS 5.7+ `"rewriteRelativeImportExtensions": true` rewrites relative `.ts`/`.tsx` to `.js`/`.jsx`, though not `paths` or `#` imports.)*
- **Tooling Compatibility & Gotchas:**
  - **Next.js Turbopack & Vitest:** Both support explicit `.ts`/`.tsx` imports natively ([Next.js Turbopack `resolveExtensions`](https://github.com/vercel/next.js/blob/canary/docs/01-app/03-api-reference/05-config/01-next-config-js/turbopack.mdx)).
  - **Payload CLI (`generate:types`, `generate:importmap`, `migrate`):** Runs via `tsx` ([Payload Outside Frameworks](https://github.com/payloadcms/payload/blob/main/docs/local-api/outside-frameworks.mdx)). Note two gotchas:
    1. `payload generate:importmap` emits `src/app/(payload)/admin/importMap.js` (`.js` extension, managed by Payload) and fails with `ERR_UNKNOWN_FILE_EXTENSION` if custom admin components import `.css`/`.scss` files directly inside files loaded by the CLI—keep global admin CSS in `app/(payload)/custom.css` or isolate client CSS imports cleanly.
    2. Never execute files importing `.tsx` with bare `node` (Node 26 native type stripping rejects `.tsx`); always invoke `tsx` or `payload run` ([Node.js TypeScript docs](https://nodejs.org/api/typescript.html)).
  - **Drizzle:** `drizzle-kit` has historical extension issues under `"moduleResolution": "nodenext"` ([`drizzle-orm#1561`](https://github.com/drizzle-team/drizzle-orm/issues/1561)); using `"bundler"` + `payload migrate` avoids this.

### 2.4 Oxlint, Oxfmt, React Compiler & Turbopack

- **Oxlint (`1.98.0`, Stable):**
  - Supports `.oxlintrc.json` or `oxlint.config.ts` (`defineConfig`).
  - **Type-aware linting:** Supports `oxlint-tsgolint` (Stable Jul 2026) and the newer Rust-based **`tsrs`** backend (`pnpm add -D oxlint tsrs`, added in Oxlint `1.92.0`, ~5× faster / ~70% less memory than `tsgolint`), invoked via `oxlint --type-aware` (and `--type-check` for TS compiler diagnostics) ([Oxlint `tsrs` blog](https://github.com/oxc-project/website/blob/main/src/blog/2026-11-17-faster-type-aware-linting-with-tsrs.md), [Oxlint Typechecker](https://github.com/oxc-project/website/blob/main/src/docs/guide/usage/typechecker.md)).
  - **React Compiler rules:** Built-in (`plugins: ["react"]`) with 22 Rules-of-React diagnostics ([Oxlint React Compiler](https://github.com/oxc-project/website/blob/main/src/blog/2026-08-18-react-compiler-support.md)).
  - **JS Plugins (`jsPlugins`):** Currently **Alpha**, supports ESLint-compatible JS/TS plugins (including `@shadcn/lint`) on `.ts`/`.tsx` files; does not support Vue/Svelte/Angular parsers or type-aware JS plugin rules ([Oxlint JS Plugins](https://github.com/oxc-project/website/blob/main/src/docs/guide/usage/linter/js-plugins.md)).
- **Oxfmt (`0.83.0`, Beta):**
  - Native Rust formatting for TS/TSX, JS/JSX, JSON/JSONC/JSON5, CSS/SCSS/PostCSS, YAML, TOML, Markdown, HTML; delegates `.mdx` to bundled Prettier via Node.js ([Oxfmt Language Support](https://github.com/oxc-project/website/blob/main/src/docs/guide/usage/formatter/language-support.md)).
  - **Built-in Tailwind class sorting:** Configure `sortTailwindcss` in `.oxfmtrc.json` / `oxfmt.config.ts` with `functions: ["cn", "clsx"]` and `stylesheet` pointing to your Tailwind v4 CSS entry ([Oxfmt Sorting](https://github.com/oxc-project/website/blob/main/src/docs/guide/usage/formatter/sorting.md)).
  - **Caveats:** Beta status (~99% Prettier v3.9.9 parity; default `printWidth: 100` vs Prettier's `80`; arbitrary third-party Prettier plugins are unsupported) ([Oxfmt Unsupported Features](https://github.com/oxc-project/website/blob/main/src/docs/guide/usage/formatter/unsupported-features.md)).
- **React Compiler & Turbopack in Next.js 16:**
  - **Turbopack** is **stable and default** for both `next dev` and `next build` in Next.js 16+ ([Next.js 16 Upgrade Guide](https://github.com/vercel/next.js/blob/canary/docs/01-app/02-guides/upgrading/version-16.mdx)). Payload 3.x `withPayload` explicitly externalizes problematic server deps (`pino`, `drizzle-kit`, `sharp`, `graphql`, etc.) via `serverExternalPackages` for clean Turbopack builds ([Payload `withPayload.js`](https://github.com/payloadcms/payload/blob/main/packages/next/src/withPayload/withPayload.js)).
  - **React Compiler options in `next.config.ts`:**
    - `reactCompiler: true` (Stable): Uses `babel-plugin-react-compiler` gated by SWC so Babel only runs on files containing JSX/Hooks ([Next.js `reactCompiler`](https://github.com/vercel/next.js/blob/canary/docs/01-app/03-api-reference/05-config/01-next-config-js/reactCompiler.mdx)).
    - `reactCompiler: true` + `experimental: { turbopackRustReactCompiler: true }`: Runs the native Rust React Compiler inside Turbopack with no Babel dependency, but is explicitly **experimental** ([Next.js `turbopackRustReactCompiler`](https://github.com/vercel/next.js/blob/canary/docs/01-app/03-api-reference/05-config/01-next-config-js/turbopackRustReactCompiler.mdx)). *Recommendation:* Enable `turbopackRustReactCompiler: true` for the POC if desired, with immediate fallback to `reactCompiler: true` alone if any hook/component miscompiles.

### 2.5 Testing with Vitest (No Playwright/E2E)

- **`apps/cms` Integration Tests:** Follow Payload's [`templates/with-postgres/vitest.config.mts`](https://github.com/payloadcms/payload/blob/main/templates/with-postgres/vitest.config.mts): run serially (`fileParallelism: false`) against a Docker Postgres test DB, load `.env.test` in `vitest.setup.ts`, boot `await getPayload({ config })`, and test Local API + multi-tenant access rules (`overrideAccess: false`, `user`).
  - **Critical teardown fix:** `await payload.destroy()` resets Drizzle's in-memory state **without calling `pool.end()`** ([`packages/drizzle/src/destroy.ts`](https://github.com/payloadcms/payload/blob/main/packages/drizzle/src/destroy.ts)). Explicitly call `await payload.db.pool?.end?.()` in `afterAll` so Vitest exits cleanly.
- **`apps/web` Component & SDK Tests:** Next.js officially documents that **Vitest cannot test `async` Server Components** ([Next.js Vitest Guide](https://github.com/vercel/next.js/blob/canary/docs/01-app/02-guides/testing/vitest.mdx)). Keep `async` RSC page wrappers thin and untested by Vitest; unit-test your `@payloadcms/sdk` data-fetching helpers in `environment: 'node'` and test synchronous/Client Components (React Aria UI, forms, preview banner) in `environment: 'jsdom'` with `@testing-library/react`.

---

## 3. Frontend, UI System, AI-Agent Guides & ONE Line Theme

### 3.1 Tailwind CSS v4 in `apps/web` and `apps/cms` (Payload Admin)

- **`apps/web` (`src/app/globals.css`):** Standard Tailwind v4 CSS-first setup:
  ```css
  @import "tailwindcss";
  @plugin "tailwindcss-react-aria-components";
  @import "tw-animate-css";
  /* If sharing components from packages/ui: */
  @source "../../packages/ui/src";
  ```
  ([Tailwind Detecting Classes](https://tailwindcss.com/docs/detecting-classes-in-source-files#setting-your-base-path), [React Aria Styling](https://react-aria.adobe.com/styling))
- **`apps/cms` (`src/app/(payload)/custom.css`):** Payload 3.x removed `admin.css` in `payload.config.ts` in favor of `app/(payload)/custom.css` and wraps all built-in Admin styles in `@layer payload-default` with `@layer payload` reserved for custom overrides ([Payload Customizing CSS](https://github.com/payloadcms/payload/blob/main/docs/admin/customizing-css.mdx), [Payload v3 Migration](https://github.com/payloadcms/payload/blob/main/docs/migration-guide/v3.mdx)).
  - **Do NOT** use `@import "tailwindcss";` directly—it pulls in `tailwindcss/preflight.css` and resets Payload Admin's typography, tables, and form inputs.
  - **Safe pattern:** Disable Preflight globally in `apps/cms` and declare layer order explicitly ([Tailwind Disabling Preflight](https://tailwindcss.com/docs/preflight#disabling-preflight)):
    ```css
    @layer payload-default, theme, base, components, utilities, payload;

    @import "tailwindcss/theme.css" layer(theme);
    @import "tailwindcss/utilities.css" layer(utilities) source("../components");
    ```
    If a custom Payload dashboard widget uses Tailwind reset-dependent styles, nest `@import "tailwindcss/preflight.css" layer(base);` inside a `.tw-scope { ... }` class applied only to that widget container.

### 3.2 `shadcn-ui/lint` and `shadcn-ui/cn`

- **`@shadcn/lint` ([`github.com/shadcn-ui/lint`](https://github.com/shadcn-ui/lint)):**
  - Agent-first Tailwind v4 design-system linter. **Natively supports Oxlint `>= 1.80`** via `"jsPlugins": ["@shadcn/lint"]` in `.oxlintrc.json`.
  - **Rules:** `shadcn/no-restyle`, `shadcn/no-raw-colors` (enforces `@theme` semantic tokens instead of `bg-pink-600` or `#BD0F72` in JSX), `shadcn/no-arbitrary-values`, `shadcn/no-inline-styles`, `shadcn/no-unknown-classes`, and `shadcn/require-static-classes`.
  - **Note:** Reads `components.json` and `tsconfig.json` aliases; invokes the installed Tailwind v4 theme as an oracle for `no-unknown-classes`.
- **`cn` ([`github.com/shadcn-ui/cn`](https://github.com/shadcn-ui/cn)):**
  - Drop-in compiled replacement for `clsx` + `tailwind-merge` (~30× faster), supporting Tailwind v4 out of the box (`pnpm add cn` or `npx shadcn@latest migrate cn`).
  - Exports `cn`, `cn/engine`, `cn/config`, `cn/lite`, and `cn/build` (`cn build` CLI to precompile project-specific merge tables).
  - **React Aria integration note:** React Aria Components allow `className` to be a render function `(renderProps) => string` ([React Aria Styling](https://react-aria.adobe.com/styling)). In shared UI wrappers, use `composeRenderProps` from `react-aria-components` before calling `cn(...)`.

### 3.3 React Aria (`react-aria-components`) in Next.js App Router

- **SSR & Locale (`I18nProvider`):** In `apps/web/src/app/[locale]/layout.tsx`, use `isRTL(locale)` from `'react-aria-components/I18nProvider'` to set `<html lang={locale} dir={isRTL(locale) ? 'rtl' : 'ltr'}>` and wrap the client provider tree in `<I18nProvider locale={locale}>` ([React Aria Frameworks](https://react-aria.adobe.com/frameworks)).
- **Next.js Client Routing (`render` prop):** Current React Aria docs recommend delegating `<Link>` (and `NavigationTree` / `Tabs`) directly to `next/link` via the `render` prop—preserving Next.js prefetching without needing a global `RouterProvider`:
  ```tsx
  'use client';
  import { Link } from 'react-aria-components/Link';
  import NextLink from 'next/link';

  export function AppLink({ href, ...props }: React.ComponentProps<typeof Link>) {
    return <Link href={href} render={(linkProps) => <NextLink {...linkProps} />} {...props} />;
  }
  ```
  ([React Aria Link](https://react-aria.adobe.com/Link))
- **Tailwind v4 Styling:** Use `tailwindcss-react-aria-components` (variants like `pressed:`, `selected:`, `hovered:`, `focus-visible:`) or native Tailwind v4 `data-selected:`, `data-pressed:`, `data-focus-visible:` variants, plus `tw-animate-css` for `data-[entering]:animate-in` / `data-[exiting]:animate-out` ([React Aria Styling](https://react-aria.adobe.com/styling)).

### 3.4 Official AI-Agent Guides (Next.js & React Aria)

- **Next.js AI Agents Guide ([`nextjs.org/docs/app/guides/ai-agents`](https://nextjs.org/docs/app/guides/ai-agents)):**
  1. Ships version-matched Markdown docs directly in `node_modules/next/dist/docs/`.
  2. Generates/updates `AGENTS.md` (add to existing repos via `npx @next/codemod@canary agents-md`) directing agents to read bundled docs before writing Next.js code.
  3. Built-in dev server MCP endpoint at `/_next/mcp`, bridged via `next-devtools-mcp` (`npx add-mcp next-devtools-mcp@latest`) for live route/error/log inspection, plus `agent-browser` for React tree inspection and `next upgrade --agent`.
- **React Aria AI Guide ([`react-aria.adobe.com/ai`](https://react-aria.adobe.com/ai)):**
  1. Official local stdio MCP server: `npx @react-aria/mcp@latest` (`list_react_aria_pages`, `get_react_aria_page_info`, `get_react_aria_page`).
  2. Official agent skills: `npx skills add https://react-aria.adobe.com`.
  3. Machine-readable index at `https://react-aria.adobe.com/llms.txt` and `.md` URL suffixes on every component page (e.g., `https://react-aria.adobe.com/Button.md`).

### 3.5 ONE Line Visual Theme & `/local-information` Information Architecture

- **Visual Theme (`https://www.one-line.com/en`):**
  - **Signature ONE Magenta:** `#BD0F72` (`RGB 189, 15, 114`) per vector brand-asset specifications ([VectorDose](https://vectordose.com), corroborated by search results). *(Note: UI scrape snippets also referenced `#c0046b` for hover/accent states; exact live CSS stylesheet custom properties and live `font-family` declarations could not be inspected due to sandbox HTTP 403 restrictions on `one-line.com`.)*
  - **Contrast & Tokens:** High-contrast clean white (`#FFFFFF`) surfaces and dark charcoal/slate neutral backgrounds paired with ONE Magenta CTAs/badges (`#BD0F72` with white text) and clean sans-serif typography suitable for dense vessel/schedule tables. Define semantic Tailwind v4 `@theme` tokens (`--color-brand`, `--color-brand-foreground`, `--color-surface`, `--color-ink`, etc.) so `@shadcn/lint`'s `no-raw-colors` rule passes cleanly.
  - **Global Navigation & Homepage Structure:** Top-level action bar (**Price, Book, Track, Schedule**) + mega-menu (**Schedule, Services / Transportation Solutions, Digital Solutions, Industries, Local Information & Contact Us, About ONE**); Hero with Cargo Tracking (B/L / Booking lookup) & Schedule Finder widgets; Go Green / Digital promotions; Footer with Customer Support, Forms, Legal/Privacy, and Copyright.
- **`/en/local-information` Information Architecture ([`one-line.com/en/local-information`](https://www.one-line.com/en/local-information)):**
  - Organized under **7 regional groupings** (**Africa, Asia, Europe, Latin America, Middle East, North America, Oceania**) linking to **country portals** (`/en/local-information/<country-slug>`, e.g., `/en/local-information/vietnam`, `/en/local-information/japan`, `/en/local-information/united-states`).
  - Each country portal houses 5 core content modules—an ideal blueprint for our Payload POC:
    1. **Local Offices & Contacts** (addresses, phone, customer service/docs emails)
    2. **Local News & Customer Advisories** (surcharges, customs/regulatory notices, port updates)
    3. **Schedules & Cut-offs** (export/import closing times, terminal info, inland schedules)
    4. **Local Charges & Tariffs** (THC, demurrage/detention, ePayment guides)
    5. **Forms & Resources** (B/L amendment, Change of Destination, Dangerous Goods, Shipper-Owned Container forms)
  - **URL Language Codes on `one-line.com`:** Global site prefixes paths with `/en/...` (`sessLocale` / `Language` cookies), alongside localized paths/subdomains using standard language codes such as `/ja`, `/vi`, `/ko`, `zh-hans`, `zh-hant`, `pt-br`. *(Complete live header selector list unverified due to sandbox 403.)*

---

## 4. Payload CMS Architecture & Feature Showcase

> **Version Baseline:** Stable Payload **v3.96.0** (primary docs verified against `v3.90.2`–`main`). Payload **4.0 Beta** introduces breaking changes in `@payloadcms/transformer-sharp`, `storage: [...]` config key, and `@payloadcms/plugin-mcp` auth—build the POC on **stable v3.x** and avoid mixing v4 beta APIs.

### 4.1 PostgreSQL + Drizzle (`@payloadcms/db-postgres`) + Docker

- **Drizzle Integration:** `postgresAdapter({ pool: { connectionString: process.env.DATABASE_URL } })` wraps Drizzle ORM and exposes `payload.db.drizzle`, `payload.db.tables`, `payload.db.enums`, and `payload.db.relations`, plus re-exported Drizzle query helpers at `@payloadcms/db-postgres/drizzle` ([Payload Postgres Docs](https://github.com/payloadcms/payload/blob/v3.90.2/docs/database/postgres.mdx)).
- **Schema Extensions:** Use `beforeSchemaInit` to register unmanaged Drizzle `pgTable` tables (non-colliding names) and `afterSchemaInit` with `extendTable(...)` to add composite indexes (e.g., `(tenant_id, _status, published_at)` for fast country news feeds).
- **Migrations Discipline:** `push: true` runs automatically only in dev (`NODE_ENV !== 'production'`). Never mix `push` and `migrate` on the same DB. For staging/GKE production, set `push: false` and run versioned TypeScript/SQL migrations generated with `payload migrate:create` and applied via `payload migrate` in CI/CD or an init job ([Payload Migrations](https://github.com/payloadcms/payload/blob/v3.90.2/docs/database/migrations.mdx)).
- **Local Docker Dev:** Run Postgres 16/17 in `compose.yaml` (`pgvector` or standard `postgres:17-alpine`) with a dedicated test DB for Vitest.

### 4.2 Multi-Tenancy: 1 Global + 26 Countries (`@payloadcms/plugin-multi-tenant`)

- **`tenants` Collection:** Stores `name`, `slug` (e.g., `global`, `vn`, `jp`, `us`, ...), `countryCode`, `region` (`africa | asia | europe | latin-america | middle-east | north-america | oceania`), `isGlobal` boolean, and `defaultLocale` / `enabledLocales`.
- **`users` Assignment (`tenantsArrayField`):** The plugin attaches a `tenants` array (`tenant` + custom `rowFields` like `roles`: `['country-admin', 'editor', 'reviewer']`) alongside a top-level user `roles` field (`['global-admin', 'global-reviewer']`) ([Multi-Tenant README](https://github.com/payloadcms/payload/blob/v3.90.2/packages/plugin-multi-tenant/README.md)). *(Constraint: `tenantsArrayField` cannot be nested inside a named `group`, `named-tab`, or `array`.)*
- **Enforcing "Global Sees All Countries; Each Country Only Sees Itself":**
  - Configure `userHasAccessToAllTenants: (user) => Boolean(user?.roles?.includes('global-admin') || user?.roles?.includes('global-reviewer'))` ([Multi-Tenant Docs](https://github.com/payloadcms/payload/blob/v3.90.2/docs/plugins/multi-tenant.mdx)).
  - Internally (`combineBaseAccessWithTenantAccess.ts`), when `userHasAccessToAllTenants` returns `true`, tenant filtering and write-enforcement checks are bypassed (Global sees all 27 tenants). For Country users, every `read`/`create`/`update`/`delete`/`readVersions` query is intersected (`AND`) with `{ tenant: { in: userAssignedTenantIDs } }` ([`combineBaseAccessWithTenantAccess.ts`](https://github.com/payloadcms/payload/blob/main/packages/plugin-multi-tenant/src/utilities/combineBaseAccessWithTenantAccess.ts)).
  - **Gotchas to remember:**
    1. Even Local API calls with `overrideAccess: true` enforce tenant membership if a `user` object is passed.
    2. If Country editors should view (read-only) Global advisories/templates, set `useTenantAccess: false` on that collection and compose `access.read` with `or(tenantAccess, { isGlobalShared: { equals: true } })`.
- **Singleton Settings per Tenant (`isGlobal: true`):** Use `collections: { 'site-settings': { isGlobal: true }, navigation: { isGlobal: true } }` so each of the 27 tenants gets a single configuration/header/office-hours record without an Admin list view.
- **Routing (`packages/plugin-multi-tenant` has no built-in hostname router):** Verified in [`packages/plugin-multi-tenant/src/index.ts`](https://github.com/payloadcms/payload/blob/main/packages/plugin-multi-tenant/src/index.ts). Path routing (`/en/local-information/[country]/...`) maps cleanly to Next.js App Router segments without multi-domain DNS/cookie complications during the POC, while still allowing subdomain rewrites later via `next.config.ts` `rewrites()` ([Multi-Tenant Example](https://github.com/payloadcms/payload/blob/v3.90.2/examples/multi-tenant/README.md)).

### 4.3 Localization (`en`, `vi`, `ja`)

- Configure in `apps/cms/src/payload.config.ts`:
  ```ts
  localization: {
    locales: [
      { label: 'English', code: 'en' },
      { label: 'Tiếng Việt', code: 'vi' },
      { label: '日本語', code: 'ja' },
    ],
    defaultLocale: 'en',
    fallback: true,
  }
  ```
  ([Payload Localization Docs](https://github.com/payloadcms/payload/blob/v3.90.2/docs/configuration/localization.mdx))
- Payload stores localized fields (`localized: true`) in companion `*_locales` Postgres tables (`_locales` suffix) and resolves `?locale=ja&fallback-locale=en` automatically across REST and `@payloadcms/sdk`.

### 4.4 Core Content Types, Forms & Media Management

- **Pages & News:** Built with `@payloadcms/richtext-lexical` (`BlocksFeature` for inline/block embeds) and modular `blocks` fields (`HeroBlock`, `ServiceGridBlock`, `VesselNoticeBannerBlock`, `LocalOfficesBlock`, `FormEmbedBlock`) ([Payload Blocks](https://github.com/payloadcms/payload/blob/v3.90.2/docs/fields/blocks.mdx), [Lexical Blocks](https://github.com/payloadcms/payload/blob/v3.90.2/docs/rich-text/blocks.mdx)).
- **Forms (`@payloadcms/plugin-form-builder`):** Generates `forms` and `form-submissions` collections ([Form Builder Docs](https://github.com/payloadcms/payload/blob/v3.90.2/docs/plugins/form-builder.mdx)).
  - **Multi-tenant security fix:** Default `form-submissions` allows public `create: () => true` and `forms` is publicly readable. Scope both collections in `multiTenantPlugin` and resolve/assign `tenant` server-side on submission (e.g., via a `beforeChange` hook looking up the parent `form.tenant`, or a dedicated Next.js/Payload submission handler calling Local API without `user`) so unauthenticated visitors cannot spoof `tenant` IDs.
  - **Localization note:** `submitButtonLabel`, `confirmationMessage`, and field `label` are `localized: true` by default ([`Forms/index.ts`](https://github.com/payloadcms/payload/blob/main/packages/plugin-form-builder/src/collections/Forms/index.ts)). If confirmation emails need per-locale translations, verify/add `localized: true` on `emails` fields via `formOverrides`.
- **Media Management (`@payloadcms/storage-gcs`):**
  - Uses `@payloadcms/storage-gcs` (`disableLocalStorage: true` set automatically), `sharp` for responsive `imageSizes`, `crop: true`, `focalPoint: true` (note: focal point UI only appears when `imageSizes` or `resizeOptions` are configured), and `localized: true` `alt` / `caption` fields ([Storage Adapters](https://github.com/payloadcms/payload/blob/v3.90.2/docs/upload/storage-adapters.mdx), [Upload Overview](https://github.com/payloadcms/payload/blob/v3.90.2/docs/upload/overview.mdx)).
  - **Access control vs CDN:** Leave `disablePayloadAccessControl` unset/`false` when tenant-private media must enforce Payload `read` access; or set `disablePayloadAccessControl: true` + public/CDN URLs for public marketing assets. Note that unlike `@payloadcms/storage-s3`, `@payloadcms/storage-gcs` does not document a built-in `signedDownloads` flag (`clientUploads: true` signs *uploads* only).

### 4.5 Cross-App Live Preview (`apps/cms` <-> `apps/web`)

- **Pattern:** Use Server-side `<RefreshRouteOnSave />` (`@payloadcms/live-preview-react`) + Next.js `draftMode()` (`/api/draft` validating `previewSecret` and Payload user auth) for RSC pages, and `useLivePreview` on client block/preview wrappers for instant keystroke updates ([Live Preview Server](https://github.com/payloadcms/payload/blob/v3.90.2/docs/live-preview/server.mdx), [Live Preview Client](https://github.com/payloadcms/payload/blob/v3.90.2/docs/live-preview/client.mdx)).
- **Multi-Tenant + Localized URL Builder:** In `admin.livePreview.url`, inspect `{ data, locale, req }` to generate `${FRONTEND_URL}/api/draft?path=/${locale.code}/local-information/${tenantSlug}/${data.slug}&previewSecret=${SECRET}`.
- **Cross-Origin Requirements (`apps/cms` on `:3001` / `cms.domain`, `apps/web` on `:3000` / `web.domain`):**
  - Configure `cors`, `csrf`, and `serverURL` in `payload.config.ts`.
  - For cross-domain cookies, set `users.auth.cookies: { sameSite: 'None', secure: true }` in HTTPS environments (conditional on `https://`, as `secure: true` fails on plain `http://localhost`) ([Payload Cookies](https://github.com/payloadcms/payload/blob/v3.90.2/docs/authentication/cookies.mdx)).
  - Send `Content-Security-Policy: frame-ancestors 'self' <CMS_ORIGIN>` from `apps/web` so Payload Admin can embed `apps/web` in the Live Preview iframe ([Payload Deployment](https://github.com/payloadcms/payload/blob/main/docs/production/deployment.mdx)).

### 4.6 Free/OSS Editorial Review Workflow

Since official multi-step Approval Workflows are a Payload Enterprise feature, build a clean, auditable OSS workflow using built-in primitives:
1. Enable `versions: { drafts: { autosave: true, schedulePublish: true }, maxPerDoc: 50 }` on `pages` and `news` ([Payload Drafts](https://github.com/payloadcms/payload/blob/v3.90.2/docs/versions/drafts.mdx)).
2. Add workflow fields: `reviewStatus` (`draft` | `in_review` | `changes_requested` | `approved`), `reviewNotes`, `reviewedBy`, `reviewedAt`.
3. **Role-Gated State Machine (`access` + `beforeChange`):**
   - **Country Editor:** Can create/edit `_status: 'draft'` and set `reviewStatus: 'in_review'` for their tenant. Field-level `access.update` on `_status` (or `beforeChange` guard) blocks Country Editors from publishing (`_status: 'published'`) or setting `reviewStatus: 'approved'` (which also gates `schedulePublish`).
   - **Country Admin / Global Reviewer:** Can transition `in_review` -> `changes_requested` or `approved` + `_status: 'published'`.
4. **Async Notifications:** On `reviewStatus` change in `afterChange`, enqueue a Payload Jobs Queue task (`req.payload.jobs.queue(...)`) to send email (`@payloadcms/email-nodemailer` / `@payloadcms/email-resend`) or Slack/Teams webhook notifications without slowing editor saves ([Payload Jobs Queue](https://github.com/payloadcms/payload/blob/v3.90.2/docs/jobs-queue/jobs.mdx)).

### 4.7 Access / Audit Logs (OSS Pattern)

Payload's root `config.hooks` only provides `afterError`, not a global `afterChange` across all collections ([Payload Hooks Overview](https://github.com/payloadcms/payload/blob/v3.90.2/docs/hooks/overview.mdx)). Implement an append-only `audit-logs` collection:
- **Access Control:** `create: () => false`, `update: () => false`, `delete: () => false`, `read`: Global Admins see all; Country Admins see their own `tenant`.
- **Shared Collection Hook Factory:** Attach `afterChange`, `afterDelete`, and `afterLogin` hooks to audited collections (`pages`, `news`, `forms`, `media`, `users`, `tenants`), writing entries via `req.payload.create({ collection: 'audit-logs', overrideAccess: true, data: ... })` (omitting `user` if cross-tenant system logging shouldn't hit tenant write rules).
- **Guardrails:** Redact sensitive keys (`password`, `salt`, `hash`, `apiKey`, form PII) before logging diffs; avoid logging `afterOperation` on high-volume public `find` reads to prevent write amplification; offload heavy shipping via `payload.jobs.queue` ([Collection Hooks](https://github.com/payloadcms/payload/blob/v3.90.2/docs/hooks/collections.mdx)).

### 4.8 Payload MCP Server (`@payloadcms/plugin-mcp`)

- Exposes collections (`find`, `create`, `update`, `delete`), globals, and custom Zod-typed tools/prompts/resources as an MCP endpoint ([Payload MCP Plugin](https://github.com/payloadcms/payload/blob/v3.90.2/docs/plugins/mcp.mdx)).
- **Multi-Tenant Security Showcase:** In v3.x, clients authenticate using an MCP API Key tied to a Payload `user`. Built-in MCP tools execute with `overrideAccess: false` and `user: req.user`—meaning an MCP key bound to a **Vietnam Editor** automatically scopes AI queries and draft creation to **Vietnam (`vn`)** only, while a **Global Admin** MCP key can query and compare content across all 27 tenants. Custom MCP tools must likewise pass `req` and `overrideAccess: false` to `payload.*` calls.

---

## 5. Business Case: Replacing 27 Drupal Sites with Payload CMS (OSS vs. Enterprise)

### 5.1 Architectural Comparison: 27 Drupal Sites vs. 1 Self-Hosted Payload Monorepo

| Dimension | Legacy: 27 Drupal Sites | Proposed: 1 Payload CMS Monorepo | Primary Sources |
| :--- | :--- | :--- | :--- |
| **Databases** | **27 isolated DBs** (`sites/<domain>/settings.php`) | **1 PostgreSQL DB** with `tenant_id` FKs & composite indexes | [Drupal Multisite](https://www.drupal.org/docs/multisite-drupal), [Payload Multi-Tenant](https://github.com/payloadcms/payload/blob/v3.90.2/docs/plugins/multi-tenant.mdx) |
| **Schema & Config** | **Config-first YAML** (`config/sync` + `Config Split`); active config lives in each DB, causing **config drift** if edited in UI | **Code-first TypeScript** (`payload.config.ts`) in Git; schema cannot drift between countries | [Drupal Config Management](https://www.drupal.org/docs/configuration-management/managing-your-sites-configuration) |
| **Upgrades & Sync** | `drush --uri=... updatedb` & `config:import` × 27 sites + 27 backups | Single **`payload migrate`** command in CI/CD against 1 DB | [Drupal Drush Workflow](https://www.drupal.org/docs/configuration-management/workflow-using-drush), [Payload Migrations](https://github.com/payloadcms/payload/blob/v3.90.2/docs/database/migrations.mdx) |
| **Global vs. Country Rollups** | Requires Feeds/API syndication across 27 sites | Native SQL/REST queries across Global + 26 countries in one system | [Payload Postgres](https://github.com/payloadcms/payload/blob/v3.90.2/docs/database/postgres.mdx) |
| **Type Safety & DX** | PHP/Twig + manual decoupled JSON:API types | End-to-end TypeScript (`payload-types.ts` -> `@payloadcms/sdk` -> React 19) | [Payload Generating Types](https://github.com/payloadcms/payload/blob/main/docs/typescript/generating-types.mdx) |

### 5.2 Self-Hosted OSS (MIT) vs. Payload Enterprise

| Capability | Self-Hosted OSS ([MIT License](https://github.com/payloadcms/payload/blob/main/LICENSE.md)) | Payload Enterprise ([`payloadcms.com/enterprise`](https://payloadcms.com/enterprise)) |
| :--- | :--- | :--- |
| **Software / Seat Cost** | **$0** (MIT license, unlimited users/tenants/locales) | Custom quote (not publicly itemized on [`payloadcms.com/pricing`](https://payloadcms.com/pricing)) |
| **Core CMS, APIs, Multi-Tenancy, Localization, GCS, Forms, MCP, Live Preview** | **Included** | Included |
| **Editorial Review Workflow** | Custom-built in OSS (shown in POC via `versions.drafts` + `reviewStatus` + RBAC + Jobs Queue) | Turnkey **Publishing Approval Workflows** |
| **Audit / Access Logs** | Custom-built in OSS (shown in POC via `audit-logs` + hooks) | Turnkey **Compliance Audit Logs** |
| **Enterprise SSO (SAML / OIDC)** | DIY custom auth strategy | Turnkey **SSO with automatic role mapping** |
| **On-Page Visual Editor** | Iframe Live Preview (edit in sidebar form) | Direct on-page click-to-edit **Visual Editor** |
| **Support & SLA** | Community (GitHub / Discord) | Dedicated engineering support & SLAs |

**Stakeholder Pitch:** Prove the 27-to-1 consolidation, TypeScript code-first velocity, multi-tenant isolation, localization, Live Preview, and AI/MCP readiness at **$0 license cost** using MIT OSS; then evaluate **Payload Enterprise** specifically to unlock turnkey SAML/OIDC SSO, Visual Editor, formal Workflows/Audit Logs, and enterprise SLA when moving from POC to production.

---

## 6. GCP Deployment & Zero-Residual Terraform Teardown

### 6.1 Recommended GCP Architecture

```
Internet ─▶ GKE Gateway (gke-l7-global-external-managed)
              ├── /* (web.domain)  ─▶ GKE Pod: apps/web (Next.js)
              └── /admin, /api     ─▶ GKE Pod: apps/cms (Payload + Next.js)
                                        ├── Sidecar: Cloud SQL Auth Proxy (127.0.0.1:5432, Workload Identity)
                                        │     └─▶ Cloud SQL Postgres 16/17 (Public IP, empty authorized_networks, ENTERPRISE)
                                        └── Workload Identity IAM ─▶ GCS Media Bucket (roles/storage.objectAdmin)
```

1. **GKE Autopilot (Recommended for POC):**
   - Control plane is `$0.10/hr`, covered by GCP's **`$74.40/mo` Free Tier credit** (1 Autopilot or 1 zonal Standard cluster per billing account) ([GKE Pricing](https://cloud.google.com/kubernetes-engine/pricing)).
   - Autopilot bills per pod vCPU/memory requested (mind minimum container floors: `50m`/`52MiB` bursting or `250m`/`512MiB` non-bursting), enables **Workload Identity Federation** and **Gateway API** by default, and eliminates node-pool management ([GKE Autopilot Overview](https://cloud.google.com/kubernetes-engine/docs/concepts/autopilot-overview)).
   - **Public nodes (or Private Google Access for Artifact Registry only):** Avoids Cloud NAT hourly/per-GiB charges ([VPC Pricing](https://cloud.google.com/vpc/pricing)).
2. **Gateway API (`gke-l7-global-external-managed`):**
   - Enabled by default on Autopilot; does **not** require a proxy-only subnet (unlike regional Gateways) ([Deploying Gateways](https://cloud.google.com/kubernetes-engine/docs/how-to/deploying-gateways)).
3. **Cloud SQL for PostgreSQL via Auth Proxy Sidecar (NO PSA):**
   - Configure `google_sql_database_instance` with `edition = "ENTERPRISE"` (required on `POSTGRES_16+` to allow `db-f1-micro` / `db-g1-small`), `ipv4_enabled = true`, and **no `authorized_networks`** (blocks all direct internet connections; optionally set `connector_enforcement = "REQUIRED"`) ([`google_sql_database_instance`](https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/sql_database_instance)).
   - Run `gcr.io/cloud-sql-connectors/cloud-sql-proxy` as a Kubernetes native sidecar (`spec.initContainers` with `restartPolicy: Always`, unless using Istio/Cloud Service Mesh where `containers` is required) and connect Payload via `127.0.0.1:5432` ([Connect from GKE](https://cloud.google.com/sql/docs/postgres/connect-kubernetes-engine), [Cloud SQL Auth Proxy](https://cloud.google.com/sql/docs/postgres/sql-proxy)).
   - Authenticate via Workload Identity (`roles/cloudsql.client`, and optionally `cloudsql.iam_authentication = "on"` + `--auto-iam-authn`; remember Postgres `google_sql_user` strips `.gserviceaccount.com` from SA names) ([`google_sql_user`](https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/sql_user)).
4. **GCS Media Bucket (`google_storage_bucket`):**
   - Set `uniform_bucket_level_access = true`, `force_destroy = true`, and `soft_delete_policy { retention_duration_seconds = 0 }` (avoids 7-day soft-delete retention on ephemeral POC buckets) ([`google_storage_bucket`](https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/storage_bucket), [GCS Soft Delete](https://cloud.google.com/storage/docs/soft-delete)).
   - Grant the `apps/cms` GSA/KSA **`roles/storage.objectAdmin`** (not `objectCreator`, which cannot read/delete/overwrite) ([GCS IAM Roles](https://cloud.google.com/storage/docs/access-control/iam-roles)). Configure `cors` if enabling `clientUploads: true`.

### 6.2 Zero-Residual `terraform destroy` Checklist (To `$0.00/mo`)

To guarantee one-pass teardown without orphaned GCP resources:

1. **Terraform Resource Flags (must be applied to state before `destroy`):**
   - `google_container_cluster`: `deletion_protection = false` ([`google_container_cluster`](https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/container_cluster)).
   - `google_sql_database_instance`: `deletion_protection = false`, `settings.deletion_protection_enabled = false`, `settings.retain_backups_on_delete = false`, no `final_backup_config`, and a `random_id` suffix on instance `name` (Cloud SQL reserves deleted names for up to 7 days) ([Cloud SQL Delete Instance](https://cloud.google.com/sql/docs/delete-instance)).
   - `google_sql_user` / `google_sql_database`: `deletion_policy = "ABANDON"` so Terraform does not fail trying to drop a Postgres user that owns Payload tables before destroying the instance ([`google_sql_user`](https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/sql_user)).
   - `google_storage_bucket`: `force_destroy = true`.
   - `google_artifact_registry_repository`: Deletes images/tags automatically on destroy ([Artifact Registry Delete Repos](https://cloud.google.com/artifact-registry/docs/repositories/delete-repos)).
2. **State Management:** Use Terraform **local state** (`.gitignore`d) for a single-developer POC so no remote GCS state bucket lingers after `terraform destroy` ([Terraform GCS Backend](https://developer.hashicorp.com/terraform/language/backend/gcs)).
3. **Mandatory Two-Phase Teardown Order (Preventing LB/NEG/PD Orphans):**
   - Do **not** embed `kubernetes`/`helm` provider resources in the same Terraform root module as the GKE cluster ([GKE with Terraform Guide](https://registry.terraform.io/providers/hashicorp/google/latest/docs/guides/using_gke_with_terraform)).
   - **Step A:** Run `kubectl delete` on all `Gateway`, `HTTPRoute`, `Ingress`, `Service` (`type: LoadBalancer`), and `PersistentVolumeClaim` resources (or `terraform destroy` the K8s root module) and verify GCP Forwarding Rules, Backend Services, and NEGs are gone—otherwise GKE deletion leaves orphaned `$18.25/mo` Load Balancers that block VPC/subnet deletion ([Deleting a GKE Cluster](https://cloud.google.com/kubernetes-engine/docs/how-to/deleting-a-cluster)).
   - **Step B:** Run `terraform destroy` on the GCP infra root module (GKE, Cloud SQL, GCS, Artifact Registry, VPC).

### 6.3 Cost Profile (`us-central1`)

| Resource | Running 24/7 (Approx. Monthly) | After Clean Teardown | Source |
| :--- | :--- | :--- | :--- |
| GKE Control Plane (1 Autopilot cluster) | **$0.00** (covered by `$74.40/mo` free tier credit) | **$0.00** | [GKE Pricing](https://cloud.google.com/kubernetes-engine/pricing) |
| GKE Autopilot Pods (`web` + `cms` + Auth Proxy) | ~**$15–$40/mo** (scales down to ~$0.05–$0.13/hr during demo sessions) | **$0.00** | [GKE Pricing](https://cloud.google.com/kubernetes-engine/pricing) |
| External App Load Balancer (Gateway API) | ~**$18.25/mo** (`$0.025/hr` base) + data processing | **$0.00** *(after Step A)* | [Cloud Load Balancing Pricing](https://cloud.google.com/load-balancing/pricing) |
| Cloud SQL Postgres (`db-f1-micro` / `db-g1-small`, `ENTERPRISE`, 10 GB SSD) | ~**$15–$28/mo** | **$0.00** | [Cloud SQL Pricing](https://cloud.google.com/sql/pricing) |
| GCS Media + Artifact Registry | **<$1/mo** (`$0.022/GB-mo` GCS; first `0.5 GiB` AR free) | **$0.00** | [GCS Pricing](https://cloud.google.com/storage/pricing), [AR Pricing](https://cloud.google.com/artifact-registry/pricing) |
| **Total** | **~$50–$90/mo** 24/7 (~**$1.70–$3/day** ephemeral) | **$0.00** | — |

---

## 7. Recommended Repository Layout & Open Decisions

### 7.1 Target Turborepo Structure

```text
payload-poc/
├── .node-version                  # 26.13.1
├── pnpm-workspace.yaml            # apps/*, packages/*, allowBuilds, engineStrict
├── package.json                   # packageManager: pnpm@12.30.1, devEngines.runtime
├── turbo.json                     # v2 tasks: generate:types, dev, build, lint, test
├── oxlint.config.ts               # oxlint + tsrs + @shadcn/lint jsPlugin
├── .oxfmtrc.json                  # oxfmt + sortTailwindcss (functions: ["cn"])
├── compose.yaml                   # Local Postgres (+ test DB) for dev & Vitest
├── apps/
│   ├── cms/                       # Payload 3.x + Next.js App Router (:3001)
│   │   ├── src/app/(payload)/custom.css   # Tailwind v4 (Preflight disabled/scoped)
│   │   ├── src/collections/       # Tenants, Users, Pages, News, Media, AuditLogs
│   │   ├── src/plugins/           # multi-tenant, form-builder, storage-gcs, mcp
│   │   ├── src/migrations/        # payload migrate:create / migrate
│   │   └── tests/int/             # Vitest Local API + pool.end() integration tests
│   └── web/                       # Public ONE-inspired shipping site (:3000)
│       ├── src/app/[locale]/local-information/[country]/
│       ├── src/app/api/draft/     # Draft Mode + Live Preview entry
│       ├── src/app/api/revalidate/# Webhook invalidated by apps/cms afterChange
│       └── src/lib/cms.ts         # Typed PayloadSDK<Config> client
├── packages/
│   ├── payload-types/             # JIT exports of generated payload-types.ts
│   ├── ui/                        # React Aria + Tailwind v4 + cn + ONE theme tokens
│   └── typescript-config/         # base.json (bundler + allowImportingTsExtensions + noEmit)
└── infra/
    ├── gcp/                       # VPC, GKE Autopilot, Cloud SQL, GCS, AR, IAM (local state)
    └── k8s/                       # Deployments, Auth Proxy sidecar, Gateway, HTTPRoutes
```

### 7.2 Open Decisions to Confirm Before Implementation

1. **Tenant Scoping of Global vs. Local Content:** Should `pages`, `news`, and `forms` published under the **Global** tenant also appear inside Country portals (read-only shared corporate advisories via `useTenantAccess: false` + `or` access rule), or stay strictly separate under `/[locale]/...` vs. `/[locale]/local-information/[country]/...`?
2. **React Compiler Mode:** Start with `reactCompiler: true` + `experimental.turbopackRustReactCompiler: true` (pure Rust, no Babel) or stick to stable `reactCompiler: true` (SWC-gated Babel)?
3. **Media Access Mode:** Should uploaded media in GCS be publicly readable via CDN/GCS URLs (`disablePayloadAccessControl: true`) for maximum storefront performance, or proxied through Payload `/api/media/file/...` to enforce per-tenant private document access?
4. **Live ONE Line Typography & Color Verification:** Once ready to style `apps/web`, inspect live `www.one-line.com` CSS tokens in a browser/DevTools to confirm exact font stack and secondary grays alongside primary ONE Magenta (`#BD0F72`).
