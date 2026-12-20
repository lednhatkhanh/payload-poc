## Antigravity Workspace Tooling

- **Antigravity-only layout:** Keep agent customizations strictly under `.agents/` and `AGENTS.md`. Do not create `.claude/`, `.cursor/`, `.codex/`, `.windsurf/`, or a legacy root `.mcp.json`.
- **Workspace MCP plugin:** Configured in `.agents/plugins/payload-poc-tooling/plugin.json` and `.agents/plugins/payload-poc-tooling/mcp_config.json` (`next-devtools`, `react-aria`).
- **Workspace skills:** Installed under `.agents/skills/` (tracked in `skills-lock.json`), including `payload`, `cms-migration`, `turborepo`, and engineering/workflow skills (`tdd`, `code-review`, `codebase-design`, `diagnosing-bugs`, `domain-modeling`, etc.).
- **Issue tracker:** Issues and specs are tracked in GitHub Issues (`lednhatkhanh/payload-poc`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.
- **Triage labels:** Uses the five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.
- **Domain docs:** Single-context layout (`GLOSSARY.md` and `docs/adr/` at the repo root). See `docs/agents/domain.md`.
- **Branching & PR policy:** Never commit directly to `main` or push directly to `origin/main`. Always create a feature/chore branch, push it, open a pull request, and wait for the required CI checks (`Lint & Types`, `Test`, `Build`) to pass before merging.

## Framework & Tooling AI Guides

### Next.js 16 & React Introspection

- **Read version-matched docs first:** Next.js 16 bundles its docs in `apps/web/node_modules/next/dist/docs/` and `apps/cms/node_modules/next/dist/docs/` (index at `00-index.md` / `index.md`). Prefer these local files over training assumptions for App Router, caching, Turbopack, and React Compiler behavior.
- **Live dev MCP:** Both `apps/web` (`:3000`) and `apps/cms` (`:3001`) expose `/_next/mcp` when running `next dev`. Use the `next-devtools` MCP server (`.agents/plugins/payload-poc-tooling/mcp_config.json`) to inspect routes, logs, and runtime errors.
- **React Compiler:** Both Next.js apps enable `reactCompiler: true` with `experimental.turbopackRustReactCompiler: true`. If a hook or third-party component hits a Rust compiler edge case, fall back to `reactCompiler: true` alone (SWC-gated Babel) and document the exact failure.
- **React introspection (`agent-browser`):** When DOM changes need tracing back to React components, open the running dev route with React DevTools enabled and inspect JSON reports (reuse the active `AGENT_BROWSER_SESSION` when using `next-dev-loop`):
  - `agent-browser --enable react-devtools open http://localhost:3000`
  - `agent-browser react tree --json` (component names, IDs, parent relationships)
  - `agent-browser react inspect <id> --json` (props, hooks, state, source location)
  - `agent-browser react suspense --json` (list Suspense boundaries; add `--only-dynamic` to hide static entries)

### React Aria

- Consult the `react-aria` MCP server (`.agents/plugins/payload-poc-tooling/mcp_config.json`) or `https://react-aria.adobe.com/llms.txt` (append `.md` to any React Aria doc URL) before building or modifying accessible primitives in `packages/ui`.
- Bind locale and RTL directionality via `LocaleProvider` (`I18nProvider` / `isRTL` from `react-aria-components/I18nProvider`) and delegate React Aria `Link` routing to `next/link` via the `render` prop.

### Payload CMS & Drizzle Boundary

- Activate the `payload` (or `cms-migration`) skill in `.agents/skills/` before changing `apps/cms/src/payload.config.ts`, collections, globals, fields, hooks, access control, localization, or Local API queries.
- After modifying CMS schemas or custom admin components, regenerate artifacts with `pnpm generate:types` (`cms#generate:types`) and `pnpm --filter cms generate:importmap`.
- **Drizzle ownership:** `@payloadcms/db-postgres` owns the primary Drizzle schema and migrations (`apps/cms/src/payload.config.ts`, `pnpm --filter cms migrate`, `pnpm --filter cms migrate:create`). This workspace uses Payload-pinned `drizzle-kit@0.31.7` (not `drizzle-kit@rc`), so `drizzle-kit mcp` and `drizzle-kit skills` are not enabled. Never run standalone `drizzle-kit push` or `drizzle-kit generate` against Payload-managed tables.

### Turborepo

- Activate the `turborepo` skill in `.agents/skills/` and read `node_modules/turbo/docs/README.md` (or run `pnpm exec turbo docs "<query>"`) for version-matched pipeline guidance. When fetching online docs, append `.md` to `turborepo.dev/docs/...` URLs.
- Keep `"description"` metadata on tasks in `turbo.json` accurate and expose required runtime env vars explicitly via `passThroughEnv`.

### Vitest AI Testing Workflow

- **Supply full context:** Before generating or editing tests, read the target source file and types, existing test files in the same package (`apps/cms/tests/` or `apps/web/tests/`), the package `vitest.config.mts` + `vitest.setup.ts`, real dependency signatures, and `AGENTS.md`.
- **Be specific about behavior:** Target concrete edge cases, validation/access-control errors, and async contracts (`.resolves` / `.rejects`), using existing Vitest patterns (`describe` blocks, `test.for`, `test.extend`). Avoid over-mocking real boundaries: CMS integration tests spin up an ephemeral `@testcontainers/postgresql` (`postgres:18-alpine`) instance via `apps/cms/vitest.global-setup.ts` (with optional `TEST_DATABASE_URL` override; `compose.yaml` is for local `pnpm dev`), and must always close `payload.destroy()` and `payload.db.pool?.end?.()` in `afterAll`.
- **Review generated assertions:** Reject tautological assertions (`toBeDefined()`) or tests that only assert on mock calls instead of observable outputs, database state, or rendered DOM roles/text.

### Code Quality, Design System & Imports

- Every relative TypeScript import MUST use explicit `.ts` / `.tsx` extensions (`moduleResolution: "bundler"`, `allowImportingTsExtensions: true`, `noEmit: true`, `verbatimModuleSyntax: true`).
- Formatting (`oxfmt` in `.oxfmtrc.json`) enforces `sortImports` and `sortTailwindcss` (`stylesheet: "./packages/ui/src/styles.css"`, `functions: ["cn", "clsx"]`). After making changes, run `pnpm format`, `pnpm format:check`, `pnpm lint` (`oxlint --type-aware` with `tsrs` and `@shadcn/lint`), and `pnpm check-types`, fixing all errors.
- Style UI strictly with semantic `@theme` tokens from `packages/ui/src/tokens.css` and `cn` (`packages/ui/src/cn.ts`); do not use raw color literals, arbitrary Tailwind values, or inline `style` props in JSX.
