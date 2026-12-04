# Backend image: Node API only. Secrets (DATABASE_URL, SESSION_SECRET…) come from
# docker compose's env_file at run time — never copied into the image.

# ---- 1. Production dependencies ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# ---- 2. Runtime ----
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
# Only the code the server needs (no .env, no SQL, no CSV)
COPY package.json server.js auth.js trades.js tickets.js ./
COPY db/cards.js ./db/cards.js
USER node
EXPOSE 3000
CMD ["node", "server.js"]
