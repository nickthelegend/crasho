# CRASHO game server (matchmaker, room host, bots) for the hackathon VPS. Build context: backend/.
# No key is baked in: the host wallet is generated on the VPS and mounted read-only at /keys/host.json.
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund && npm cache clean --force
COPY tsconfig.json ./
COPY sdk ./sdk
COPY server ./server
ENV NODE_ENV=production PORT=8787 CRASHO_HOST_KEY=/keys/host.json NODE_OPTIONS=--max-old-space-size=384
USER node
EXPOSE 8787
CMD ["npx", "tsx", "server/src/index.ts"]
