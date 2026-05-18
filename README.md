# AfroTrace

Initial AfroTrace workspace scaffold.

## Stack

- pnpm workspace with Turborepo
- React, Vite, TypeScript, TailwindCSS, shadcn/ui config, Radix UI, Lucide React
- React Router, React Query, Zustand, React Hook Form, Zod, TanStack Table, React Dropzone
- NestJS API with TypeORM, PostgreSQL, Redis, BullMQ, Helmet, throttling, Pino logging
- NestJS worker with BullMQ processors
- Python FastAPI AI service with Pydantic, Sentence Transformers, CLIP model constants, Ruff, Pytest
- PostgreSQL with pgvector and Redis through Docker Compose
- Cloudinary dependency and storage service abstraction
- Solidity, Hardhat, OpenZeppelin, Viem, Wagmi

## Local Development

Copy the development environment file if you need local overrides. Do not commit real secrets.

```sh
cp .env.example .env
```

Start the complete local stack through Docker:

```sh
docker compose up --build
```

The Node services run with the repository bind-mounted into `/workspace`, so API, worker, and web dev servers execute the current local source rather than a stale image copy.

The local blockchain stack runs Hardhat on `localhost:8545`. Compose starts `blockchain-node`, runs the one-shot `blockchain-deploy` service, and writes the active local NFT contract address to `blockchain/deployments/localhost.json`. API and worker services read `CONTRACT_ADDRESS` first and fall back to that deployment file for local development.

Service URLs:

- Web: http://localhost:5174
- API health: http://localhost:3000/api/v1/health
- AI service health: http://localhost:8000/health

Seed development data:

```sh
pnpm --filter @afrotrace/api seed:dev
```

## Checks

```sh
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

AI service checks:

```sh
pip install -r apps/ai-service/requirements.txt
ruff check apps/ai-service
pytest apps/ai-service/tests
```

## Setup Contracts

The setup contracts for versioning, idempotency, request correlation, domain events, domain states, dead-letter handling, storage, security, audit logs, blockchain networks, AI settings, and seed data live under `docs/`.
