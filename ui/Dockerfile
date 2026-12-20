# syntax=docker/dockerfile:1

# IMPORTANT: Node.js Version Maintenance
# This Dockerfile uses Node.js 24.13.0-slim, which was the latest LTS version at the time of writing.
# To ensure security and compatibility, regularly update the NODE_VERSION ARG to the latest LTS version.
ARG NODE_VERSION=24.13.0-slim

# ============================================
# Inputs from outside ui/
# ============================================
# The UI uses two things that live outside ui/. They come in as named build
# contexts, and scripts/docker-build.sh passes both (run it from the repo root):
#
#   docker buildx build --load \
#     --build-context app-sdk=packages/app-sdk \
#     --build-context gds=.cache/gds/$(cat scripts/lib/gds-ref) \
#     -t ds-shell-ui ui
#
# - app-sdk: the App SDK (package.json: "file:../packages/app-sdk").
# - gds: GDS built from gds-ds at the commit in scripts/lib/gds-ref, as
#   tarballs (scripts/gds-from-source.sh makes them). The UI and the App SDK use
#   GDS's Drawer, and no published GDS release has it yet. Once one does, drop
#   this context and the GDS steps below and let npm ci install GDS from GitHub
#   Packages, with the token as a BuildKit secret (never an ARG or ENV).
#
# A named context replaces the stage of the same name, so the two stages below
# only run, and stop the build, when a context is missing.
FROM node:${NODE_VERSION} AS app-sdk
RUN echo "Missing --build-context app-sdk=packages/app-sdk. See scripts/docker-build.sh." && exit 1

FROM node:${NODE_VERSION} AS gds
RUN echo "Missing --build-context gds=.cache/gds/<commit>. See scripts/docker-build.sh." && exit 1

# Points a package.json's GDS dependencies at the tarballs in /gds, with an
# override so GDS's own dependency on gds-tokens uses the tarball too. The same
# swap scripts/lib/install-deps.mjs makes for scripts/dev.sh.
FROM scratch AS gds-swap
COPY <<'EOF' /use-gds-tarballs.cjs
const fs = require('node:fs');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const tarballs = fs.readdirSync('/gds').filter((file) => file.endsWith('.tgz'));
if (tarballs.length === 0) throw new Error('No GDS tarballs in /gds: check --build-context gds=...');
pkg.overrides ??= {};
for (const file of tarballs) {
  const name = file.replace(/^open-earth-foundation-(.+)-\d+\.\d+\.\d+.*\.tgz$/, '@open-earth-foundation/$1');
  const spec = `file:/gds/${file}`;
  pkg.overrides[name] = spec;
  for (const field of ['dependencies', 'devDependencies']) {
    if (pkg[field]?.[name]) pkg[field][name] = spec;
  }
}
fs.writeFileSync('package.json', `${JSON.stringify(pkg, null, 2)}\n`);
EOF

# ============================================
# Stage 0: Build the App SDK (its dist/ is not in git)
# ============================================

FROM node:${NODE_VERSION} AS app-sdk-build

WORKDIR /packages/app-sdk

COPY --from=gds / /gds/
COPY --from=gds-swap /use-gds-tarballs.cjs /usr/local/lib/
COPY --from=app-sdk package.json .npmrc tsconfig.json tsconfig.build.json ./
COPY --from=app-sdk src ./src

RUN --mount=type=cache,target=/root/.npm \
  node /usr/local/lib/use-gds-tarballs.cjs \
  && npm install --no-audit --no-fund \
  && npm run build

# ============================================
# Stage 1: Dependencies Installation Stage
# ============================================

FROM node:${NODE_VERSION} AS dependencies

# Set working directory
WORKDIR /app

# Copy package-related files first to leverage Docker's caching mechanism
COPY package.json yarn.lock* package-lock.json* pnpm-lock.yaml* pnpm-workspace.yaml* .npmrc* ./

# The App SDK at ../packages/app-sdk, as npm packs it (package.json "files"),
# and the GDS tarballs.
COPY --from=app-sdk package.json README.md /packages/app-sdk/
COPY --from=app-sdk styles /packages/app-sdk/styles
COPY --from=app-sdk-build /packages/app-sdk/dist /packages/app-sdk/dist
COPY --from=gds / /gds/
COPY --from=gds-swap /use-gds-tarballs.cjs /usr/local/lib/

# Install project dependencies from the lockfile. GDS comes from the tarballs,
# so npm install (not npm ci) changes only the GDS entries; every other package
# stays at the version in package-lock.json. No registry token is needed.
RUN --mount=type=cache,target=/root/.npm \
  --mount=type=cache,target=/usr/local/share/.cache/yarn \
  --mount=type=cache,target=/root/.local/share/pnpm/store \
  if [ -f package-lock.json ]; then \
  node /usr/local/lib/use-gds-tarballs.cjs && npm install --no-audit --no-fund; \
  elif [ -f yarn.lock ]; then \
  corepack enable yarn && yarn install --frozen-lockfile --production=false; \
  elif [ -f pnpm-lock.yaml ]; then \
  corepack enable pnpm && pnpm install --frozen-lockfile; \
  else \
  echo "No lockfile found." && exit 1; \
  fi

# ============================================
# Stage 2: Build Next.js application in standalone mode
# ============================================

FROM node:${NODE_VERSION} AS builder

# Set working directory
WORKDIR /app

# Copy project dependencies from dependencies stage
COPY --from=dependencies /app/node_modules ./node_modules

# Copy application source code
COPY . .

ENV NODE_ENV=production

# Next.js collects completely anonymous telemetry data about general usage.
# Learn more here: https://nextjs.org/telemetry
# Uncomment the following line in case you want to disable telemetry during the build.
# ENV NEXT_TELEMETRY_DISABLED=1

# Build Next.js application
# If you want to speed up Docker rebuilds, you can cache the build artifacts
# by adding: --mount=type=cache,target=/app/.next/cache
# This caches the .next/cache directory across builds, but it also prevents
# .next/cache/fetch-cache from being included in the final image, meaning
# cached fetch responses from the build won't be available at runtime.
RUN if [ -f package-lock.json ]; then \
  npm run build; \
  elif [ -f yarn.lock ]; then \
  corepack enable yarn && yarn build; \
  elif [ -f pnpm-lock.yaml ]; then \
  corepack enable pnpm && pnpm build; \
  else \
  echo "No lockfile found." && exit 1; \
  fi

# ============================================
# Stage 3: Run Next.js application
# ============================================

FROM node:${NODE_VERSION} AS runner

# Set working directory
WORKDIR /app

# Set production environment variables
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Next.js collects completely anonymous telemetry data about general usage.
# Learn more here: https://nextjs.org/telemetry
# Uncomment the following line in case you want to disable telemetry during the run time.
ENV NEXT_TELEMETRY_DISABLED=1

# Copy production assets
COPY --from=builder --chown=node:node /app/public ./public

# Set the correct permission for prerender cache
RUN mkdir .next
RUN chown node:node .next

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

# If you want to persist the fetch cache generated during the build so that
# cached responses are available immediately on startup, uncomment this line:
# COPY --from=builder --chown=node:node /app/.next/cache ./.next/cache

# Switch to non-root user for security best practices
USER node

# Expose port 3000 to allow HTTP traffic
EXPOSE 3000

# Start Next.js standalone server
CMD ["node", "server.js"]
