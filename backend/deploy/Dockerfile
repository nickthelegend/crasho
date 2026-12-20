# CRASHO game server (matchmaker, room host, bots) for the hackathon VPS. Build context: backend/.
# No key is baked in: the host wallet is generated on the VPS and mounted read-only at /keys/host.json.
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund && npm cache clean --force
COPY tsconfig.json ./
COPY sdk ./sdk
COPY server ./server
COPY scripts/setup-products.ts scripts/reward-policy.ts scripts/index-proofs.ts scripts/setup-reserve.ts scripts/guest.ts ./scripts/
RUN mkdir -p /app/data && chown node:node /app/data
ENV NODE_ENV=production PORT=8787 CRASHO_HOST_KEY=/keys/host.json CRASHO_DATA_DIR=/app/data NODE_OPTIONS=--max-old-space-size=384
USER node
EXPOSE 8787
CMD ["npx", "tsx", "server/src/index.ts"]
