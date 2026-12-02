FROM node:22-bookworm-slim AS base
RUN corepack enable
WORKDIR /app

FROM base AS dev

FROM base AS prod
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm run build && pnpm prune --prod
CMD ["node", "dist/src/main.js"]
