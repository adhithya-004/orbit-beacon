# Stage 1: Install production dependencies only
FROM node:22-trixie-slim AS dependencies
ARG GIT_COMMIT
ARG BUILD_TIME
ARG GITHUB_USERNAME

ENV GIT_COMMIT=$GIT_COMMIT
ENV BUILD_TIME=$BUILD_TIME
ENV GITHUB_USERNAME=$GITHUB_USERNAME
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

# Stage 2: Production runtime
FROM node:22-trixie-slim AS production
RUN apt-get update \
    && apt-get upgrade -y \
    && rm -rf /var/lib/apt/lists/*
ARG GIT_COMMIT
ARG BUILD_TIME
ARG GITHUB_USERNAME

ENV NODE_ENV=production
ENV GIT_COMMIT=${GIT_COMMIT}
ENV BUILD_TIME=${BUILD_TIME}
ENV GITHUB_USERNAME=${GITHUB_USERNAME}
WORKDIR /app

COPY --from=dependencies --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package*.json ./
COPY --chown=node:node src ./src
COPY --chown=node:node migrations ./migrations

RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:3000/health', r => process.exit(r.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"

CMD ["node", "src/index.js"]
