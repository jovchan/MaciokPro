# Stage 1: Build @mahcok/shared and @mahcok/server
FROM node:20-alpine AS builder
WORKDIR /app

# Copy workspace manifests for cached dependency install
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/server/package.json ./packages/server/
COPY packages/client/package.json ./packages/client/

RUN npm ci --workspace=packages/shared --workspace=packages/server --include-workspace-root

# Copy backend & shared source only
COPY packages/shared ./packages/shared
COPY packages/server ./packages/server

RUN npm run build -w packages/shared && npm run build -w packages/server

# Stage 2: Minimal production runtime (~140MB image, ~50-80MB RAM)
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001

COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/server/package.json ./packages/server/
COPY packages/client/package.json ./packages/client/

RUN npm ci --omit=dev --workspace=packages/shared --workspace=packages/server

COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/packages/server/dist ./packages/server/dist

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/health || exit 1

CMD ["node", "packages/server/dist/server.js"]
