# syntax=docker/dockerfile:1.7
# ──────────────────────────────────────────────────────────────────────────────
#  SocialHub — production image (Next.js standalone server + Prisma)
#
#  docker build -t socialhub \
#    --build-arg NEXT_PUBLIC_PUSHER_KEY=... --build-arg NEXT_PUBLIC_PUSHER_CLUSTER=eu .
#  docker run -p 3000:3000 --env-file .env.production socialhub
#
#  NEXT_PUBLIC_* values are inlined into the browser bundle at build time, so they
#  are build args. Everything else (DATABASE_URL, JWT_SECRET, …) is read at runtime.
# ──────────────────────────────────────────────────────────────────────────────
# Debian slim (glibc) — the most trouble-free base for Prisma's query engine.
# Overridable, e.g. --build-arg NODE_IMAGE=mirror.gcr.io/library/node:22-bookworm-slim if Docker Hub rate-limits you
ARG NODE_IMAGE=node:22-bookworm-slim

# ── 1. dependencies (cached until package-lock.json changes) ──────────────────
FROM ${NODE_IMAGE} AS deps
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

# ── 2. build ──────────────────────────────────────────────────────────────────
FROM ${NODE_IMAGE} AS builder
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG NEXT_PUBLIC_PUSHER_KEY=""
ARG NEXT_PUBLIC_PUSHER_CLUSTER="eu"
ARG NEXT_PUBLIC_DEMO_MODE="false"
ARG NEXT_PUBLIC_IOS_APP_ID=""
ENV NEXT_PUBLIC_PUSHER_KEY=$NEXT_PUBLIC_PUSHER_KEY \
    NEXT_PUBLIC_PUSHER_CLUSTER=$NEXT_PUBLIC_PUSHER_CLUSTER \
    NEXT_PUBLIC_DEMO_MODE=$NEXT_PUBLIC_DEMO_MODE \
    NEXT_PUBLIC_IOS_APP_ID=$NEXT_PUBLIC_IOS_APP_ID \
    NEXT_TELEMETRY_DISABLED=1 \
    BUILD_STANDALONE=1 \
    # placeholders so `next build` can load modules — never used to connect
    DATABASE_URL="postgresql://build:build@localhost:5432/build" \
    DIRECT_URL="postgresql://build:build@localhost:5432/build" \
    JWT_SECRET="build-time-placeholder-not-used-at-runtime-000000"
RUN npm run build

# ── 3. runtime ────────────────────────────────────────────────────────────────
FROM ${NODE_IMAGE} AS runner
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs --no-create-home nextjs

# Prisma CLI (same version as the client) for `prisma migrate deploy` on start-up
RUN npm install -g prisma@5.22.0 --no-audit --no-fund && npm cache clean --force

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --chown=nextjs:nodejs docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh

USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# the entrypoint exec's node, so it is PID 1 and receives SIGTERM directly (run with --init if you prefer a reaper)
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "server.js"]
