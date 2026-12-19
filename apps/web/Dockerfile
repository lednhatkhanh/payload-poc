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
    pnpm install --frozen-lockfile --filter web...

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=deps /app/packages ./packages
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .node-version ./
COPY packages ./packages
COPY apps/web ./apps/web
ARG NEXT_PUBLIC_CMS_URL=http://localhost:3001
ENV NEXT_PUBLIC_CMS_URL=${NEXT_PUBLIC_CMS_URL}
RUN mkdir -p /app/apps/web/public
RUN pnpm --filter web build
RUN rm -f /app/apps/web/.next/standalone/apps/web/.env \
          /app/apps/web/.next/standalone/apps/web/.env.production \
          /app/apps/web/.next/standalone/.env \
          /app/apps/web/.next/standalone/.env.production

FROM node:26-slim AS runtime
LABEL org.opencontainers.image.title="payload-poc-web" \
      org.opencontainers.image.description="Next.js public shipping portal frontend" \
      org.opencontainers.image.source="https://github.com/lednhatkhanh/payload-poc"

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

WORKDIR /app

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y --no-install-recommends ca-certificates

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 --ingroup nodejs nextjs

COPY --from=build --link --chown=1001:1001 /app/apps/web/.next/standalone ./
COPY --from=build --link --chown=1001:1001 /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --link --chown=1001:1001 /app/apps/web/public ./apps/web/public

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "apps/web/server.js"]
