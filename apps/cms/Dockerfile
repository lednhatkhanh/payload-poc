# syntax=docker/dockerfile:1

FROM node:26-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
RUN npm install -g pnpm@12.30.1

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .node-version ./
COPY apps/cms/package.json ./apps/cms/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY packages/payload-types/package.json ./packages/payload-types/package.json
COPY packages/typescript-config/package.json ./packages/typescript-config/package.json
COPY packages/ui/package.json ./packages/ui/package.json
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter cms...

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/cms/node_modules ./apps/cms/node_modules
COPY --from=deps /app/packages ./packages
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .node-version ./
COPY packages ./packages
COPY apps/cms ./apps/cms
RUN mkdir -p /app/apps/cms/public
RUN pnpm --filter cms build
RUN rm -f /app/apps/cms/.next/standalone/apps/cms/.env \
          /app/apps/cms/.next/standalone/apps/cms/.env.production \
          /app/apps/cms/.next/standalone/.env \
          /app/apps/cms/.next/standalone/.env.production

# Optional CLI migration target (`docker build --target migrate -f apps/cms/Dockerfile .`)
# Includes `payload`, `tsx`, and workspace source for one-off `payload migrate` Jobs.
FROM build AS migrate
ENV NODE_ENV=production
ENV HOME=/tmp
WORKDIR /app/apps/cms
USER node
CMD ["./node_modules/.bin/payload", "migrate"]

FROM node:26-slim AS runtime
LABEL org.opencontainers.image.title="payload-poc-cms" \
      org.opencontainers.image.description="Self-hosted Payload CMS + Next.js admin/API server" \
      org.opencontainers.image.source="https://github.com/lednhatkhanh/payload-poc"

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3001
ENV HOSTNAME=0.0.0.0

WORKDIR /app

# Ensure CA certificates are available for HTTPS calls to GCS / external APIs
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y --no-install-recommends ca-certificates

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 --ingroup nodejs nextjs

# Copy standalone server bundle (includes traced sharp Linux native binaries & Payload runtime)
COPY --from=build --link --chown=1001:1001 /app/apps/cms/.next/standalone ./
COPY --from=build --link --chown=1001:1001 /app/apps/cms/.next/static ./apps/cms/.next/static
COPY --from=build --link --chown=1001:1001 /app/apps/cms/public ./apps/cms/public

# Ensure local fallback media dir is writable by non-root user
RUN mkdir -p /app/apps/cms/media && chown -R 1001:1001 /app/apps/cms/media

COPY --link --chown=1001:1001 --chmod=755 apps/cms/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

USER nextjs
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3001) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "apps/cms/server.js"]
