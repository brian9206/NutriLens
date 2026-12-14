# syntax=docker/dockerfile:1

# Prisma only ships `debian-openssl-*` engines, so the base must be Debian (Alpine is musl).
# `-slim` has no `openssl` binary, and Prisma shells out to it to pick its engine, so every
# stage that runs Prisma installs it; otherwise `prisma generate` warns and fetches the
# openssl-1.1.x engine, which does not match the runtime.
ARG NODE_VERSION=24-bookworm-slim

FROM node:${NODE_VERSION} AS deps
RUN apt-get update \
 && apt-get install --no-install-recommends -y openssl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
# A second, production-only install for `prisma migrate deploy` at container start. It lives in
# its own directory so `npm ci` gets a lockfile and does not have to install over the dev tree.
# `--install-strategy=legacy` keeps npm's hoisting, which the nested `@prisma/*` packages rely on,
# and `--ignore-scripts` keeps the `@prisma/client` postinstall from writing a stub client.
RUN mkdir /prod \
 && cp package.json package-lock.json /prod/ \
 && cd /prod \
 && npm ci --omit=dev --install-strategy=legacy --ignore-scripts \
 && rm -rf /prod/node_modules/.prisma

FROM node:${NODE_VERSION} AS builder
# `next build` imports the env module (`src/lib/env.ts`, which requires DATABASE_URL) while
# collecting route data, but never connects to a database. This placeholder satisfies the
# schema; Next.js does not carry a builder-stage ENV into the runtime image.
ARG DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder?schema=public"
# `.git` is not in the build context, so the version stamp (`next.config.ts`) falls back to the
# build time alone unless the commit arrives as a build arg: `DOKPLOY_COMMIT_HASH` (Dokploy passes
# it automatically) or `GIT_COMMIT` (`--build-arg GIT_COMMIT=$(git rev-parse --short HEAD)`).
# `DOKPLOY_COMMIT_HASH` wins when both are set.
ARG DOKPLOY_COMMIT_HASH=""
ARG GIT_COMMIT=""
ENV DATABASE_URL=${DATABASE_URL} \
    DOKPLOY_COMMIT_HASH=${DOKPLOY_COMMIT_HASH} \
    GIT_COMMIT=${GIT_COMMIT} \
    NEXT_TELEMETRY_DISABLED=1
RUN apt-get update \
 && apt-get install --no-install-recommends -y openssl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Runs `prisma generate`, then `scripts/build.mjs`: it stamps the build version into `public/sw.js`
# and hands the same version to `next build`, which emits `.next/standalone` (`output` in
# next.config.ts).
RUN npm run build

FROM node:${NODE_VERSION} AS runner
RUN apt-get update \
 && apt-get install --no-install-recommends -y openssl \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs nextjs
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Standalone server (`server.js`) plus the static assets it does not copy itself.
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# `prisma migrate deploy` runs from the production dependency tree (Prisma CLI and the schema
# engine). The generated client is not copied with it: `postinstall` here would emit a stub
# `.prisma/client` that shadows the one Next.js traced into the standalone server.
COPY --from=deps --chown=nextjs:nodejs /prod/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma

COPY --chown=nextjs:nodejs docker-entrypoint.sh ./

USER nextjs
EXPOSE 3000

ENTRYPOINT ["/bin/sh", "docker-entrypoint.sh"]
