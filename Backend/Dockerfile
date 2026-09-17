# syntax=docker/dockerfile:1
# --------------------------------------------------------
# Marfex AI - Production Backend Dockerfile (Node.js 22 LTS Alpine)
# --------------------------------------------------------

FROM node:22-alpine AS base

# Install dumb-init for proper PID 1 signal forwarding
RUN apk add --no-cache dumb-init

WORKDIR /app

# Stage 1: Install production dependencies
FROM base AS dependencies
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Stage 2: Final minimal production image
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000

# Run container as unprivileged node user for enterprise security
USER node

WORKDIR /app

# Copy dependencies and application source
COPY --chown=node:node --from=dependencies /app/node_modules ./node_modules
COPY --chown=node:node . .

EXPOSE 3000

# Built-in Docker health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/ || exit 1

ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["node", "server.js"]
