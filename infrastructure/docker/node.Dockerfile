FROM node:22-alpine

WORKDIR /workspace
RUN apk add --no-cache python3 make g++
RUN corepack enable

COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/api/package.json apps/api/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
COPY packages/shared-utils/package.json packages/shared-utils/package.json
COPY packages/blockchain-sdk/package.json packages/blockchain-sdk/package.json
COPY packages/ui/package.json packages/ui/package.json
COPY blockchain/package.json blockchain/package.json

RUN pnpm install --frozen-lockfile=false

COPY eslint.config.mjs ./
COPY apps ./apps
COPY packages ./packages
COPY blockchain ./blockchain

RUN pnpm turbo build --filter=@afrotrace/shared-types --filter=@afrotrace/shared-utils --filter=@afrotrace/blockchain-sdk --filter=@afrotrace/ui

CMD ["pnpm", "dev"]
