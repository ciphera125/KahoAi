# Kaho AI Studio API. Build from the backend/ folder:  docker build -t kaho-backend backend
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

FROM node:22-slim
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    INTERNAL_HOST=0.0.0.0 \
    PORT=8020 \
    INTERNAL_PORT=8021
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
USER node
EXPOSE 8020
HEALTHCHECK --interval=30s --start-interval=3s --timeout=5s --start-period=150s --retries=10 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8020)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# node, not npm: signals (SIGTERM) must reach the server so it can finish requests in flight.
CMD ["node", "src/server.js"]
