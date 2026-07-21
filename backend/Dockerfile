# Multi-stage production Dockerfile — build context is repository root
FROM node:20-alpine AS deps
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci --omit=dev

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY backend/ ./
COPY database/ ./database/
RUN mkdir -p uploads/csv uploads/attachments
ENV SCHEMA_SQL_PATH=/app/database/schema.sql
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=5 \
  CMD wget -qO- http://localhost:5000/health || exit 1
CMD ["node", "src/server.js"]
