# syntax=docker/dockerfile:1.7
# A single-server install. Prerender only after the runtime database is ready.
FROM node:24.22.3-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* && npm install -g pnpm@10.32.1
COPY package.json pnpm-lock.yaml ./
COPY patches ./patches
RUN pnpm install --frozen-lockfile
COPY --chown=node:node . .
RUN mkdir -p /app/.local/media && chown node:node /app && chown -R node:node /app/.local
USER node
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3051
EXPOSE 3051
HEALTHCHECK --interval=20s --timeout=8s --start-period=15m --retries=4 \
  CMD curl -fsS http://127.0.0.1:3051/healthz/ >/dev/null || exit 1
CMD ["sh", "-ec", "pnpm migrate && pnpm check:schema && (test -f .built || (pnpm build && touch .built)) && exec pnpm start"]
