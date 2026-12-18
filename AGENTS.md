## Agent skills

### Issue tracker

Issues and specs are tracked in GitHub Issues (`lednhatkhanh/payload-poc`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout (`GLOSSARY.md` and `docs/adr/` at the repo root). See `docs/agents/domain.md`.

## Framework & Design-System AI Guides

### Next.js AI Agents

- **STOP and read version-matched docs before writing Next.js code:** Next.js 16 bundles its documentation inside `apps/web/node_modules/next/dist/docs/` and `apps/cms/node_modules/next/dist/docs/` (index at `00-index.md` / `index.md`). Prefer those local files over training-data assumptions for App Router, caching, Turbopack, and React Compiler behavior.
- **Live dev inspection:** Both `apps/web` (`:3000`) and `apps/cms` (`:3001`) expose Next.js's built-in `/_next/mcp` endpoint when running `next dev`. Use `next-devtools-mcp` (configured in `.mcp.json`) to inspect routes, logs, and runtime errors.
- **React Compiler:** Both Next.js apps enable `reactCompiler: true` with `experimental.turbopackRustReactCompiler: true`. If a specific hook or third-party component hits a Rust compiler edge case, fall back to `reactCompiler: true` alone (SWC-gated Babel) and document the exact failure.

### React Aria AI Guide

- Consult the `@react-aria/mcp` server (configured in `.mcp.json`) or `https://react-aria.adobe.com/llms.txt` (and `.md` component docs) before building or modifying accessible primitives in `packages/ui`.
- Bind locale and RTL directionality via `LocaleProvider` (`I18nProvider` / `isRTL` from `react-aria-components/I18nProvider`) and delegate React Aria `Link` routing to `next/link` via the `render` prop.

### Code Quality, Design System & Imports

- Every relative TypeScript import MUST use explicit `.ts` / `.tsx` extensions (`moduleResolution: "bundler"`, `allowImportingTsExtensions: true`, `noEmit: true`, `verbatimModuleSyntax: true`).
- After making changes, run `pnpm lint` (`oxlint --type-aware` with `tsrs` and `@shadcn/lint`) and `pnpm format:check` (`oxfmt`) and fix all errors.
- Style UI strictly with semantic `@theme` tokens from `packages/ui/src/tokens.css` and `cn` (`packages/ui/src/cn.ts`); do not use raw color literals, arbitrary Tailwind values, or inline `style` props in JSX.
