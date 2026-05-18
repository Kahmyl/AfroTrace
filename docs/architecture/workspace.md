# Workspace Architecture

AfroTrace starts as a pnpm and Turborepo monorepo. The local development entrypoint is Docker Compose, which starts PostgreSQL with pgvector, Redis, the NestJS API, the NestJS worker, the FastAPI AI service, and the Vite web app.

The API is versioned under `/api/v1`. Shared lifecycle states, domain event names, audit action names, API error shape, and idempotency types live in `packages/shared-types`. Cross-service setup constants live in `packages/shared-utils`.

This workspace intentionally defines contracts and bootstrap services only. Product workflows should build on these contracts rather than introducing duplicate states, event names, headers, or error response formats.
