# Stage 1: Build frontend assets
FROM node:22-trixie-slim AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN node build.js

# Stage 2: Production runtime
FROM node:22-trixie-slim AS production

ENV NODE_ENV=production
WORKDIR /app

RUN apt-get update \
    && apt-get upgrade -y \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder --chown=node:node /app/dist ./dist
COPY --chown=node:node serve.js ./serve.js

RUN rm -rf /usr/local/lib/node_modules/npm \
    /usr/local/bin/npm \
    /usr/local/bin/npx

USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "require('http').get('http://127.0.0.1:8080/', r => process.exit(r.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"

CMD ["node", "serve.js"]
