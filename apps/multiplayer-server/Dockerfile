# ENE Multiplayer Server — Production Dockerfile (Node 24 slim)
# Build from repository root:
#   docker build -f apps/multiplayer-server/Dockerfile -t ene-server .
# Run:
#   docker run -p 2567:2567 --env-file .env ene-server

FROM node:24-slim AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/utilities/package.json packages/utilities/
COPY packages/mission-configs/package.json packages/mission-configs/
COPY apps/multiplayer-server/package.json apps/multiplayer-server/

RUN npm ci --workspace=@ene/shared-types --workspace=@ene/utilities --workspace=@ene/mission-configs --workspace=@ene/multiplayer-server

COPY packages/ packages/
COPY apps/multiplayer-server/ apps/multiplayer-server/

RUN npm run build --workspace=@ene/shared-types \
  && npm run build --workspace=@ene/utilities \
  && npm run build --workspace=@ene/mission-configs \
  && npm run build --workspace=@ene/multiplayer-server

FROM node:24-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=2567

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/multiplayer-server/package.json ./apps/multiplayer-server/
COPY --from=builder /app/apps/multiplayer-server/dist ./apps/multiplayer-server/dist

EXPOSE 2567
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT||2567) + '/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "apps/multiplayer-server/dist/index.js"]
