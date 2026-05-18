# Architecture, Infrastructure, And Scaling Strategy

AfroTrace uses a modular monorepo architecture for the MVP and early production stages. The architecture is optimized for fast product iteration, clear domain ownership, asynchronous AI and blockchain workflows, and progressive scaling.

The platform begins as a modular system rather than a distributed microservice estate. Domain boundaries are explicit from the start so heavily loaded areas can later split into independently deployed services without a full rewrite.

## Application Architecture

The core platform is organized around:

- a React web application
- a NestJS marketplace API
- a Python/FastAPI AI service
- Redis-backed background workers
- PostgreSQL as the operational database
- pgvector for early semantic and visual search
- Cloudinary for media storage and delivery
- smart contracts and blockchain indexers for trust-critical records

## Frontend

The React frontend owns user-facing marketplace, artist, buyer, and admin experiences.

Responsibilities:

- buyer marketplace browsing
- artwork detail and discovery views
- artist dashboard
- artwork upload flow
- admin moderation dashboard
- search and recommendation UI
- wallet connection flow
- order, ownership, and transaction status views

The frontend treats blockchain operations as asynchronous platform workflows rather than blocking page-level interactions.

## Core Backend

The NestJS API owns transactional business workflows.

Responsibilities:

- authentication and authorization
- user and artist management
- artwork listing APIs
- order management
- payment coordination
- provenance records
- royalty records
- admin workflows
- blockchain coordination
- event emission for async work

The backend is structured as a modular monolith with clear modules for users, artists, artworks, orders, payments, provenance, royalties, admin, and blockchain coordination.

## AI Service

The Python/FastAPI AI service owns compute-heavy and model-driven workloads.

Responsibilities:

- semantic embedding generation
- image embedding generation
- visual similarity search support
- auto-tagging
- recommendation logic
- dynamic pricing signals
- demand forecasting signals
- provenance scoring
- fraud and anomaly signals

The AI service communicates with the core platform through APIs, queues, and persisted derived metadata. It does not own source-of-truth marketplace records.

## Storage

Cloudinary stores artwork media for the MVP.

Responsibilities:

- original artwork uploads
- optimized derivatives
- thumbnails and previews
- CDN delivery
- media metadata

The database stores media references, public IDs, derived metadata, and ownership relationships. Large binary assets are not stored in PostgreSQL.

## Database And Search

PostgreSQL is the operational source of truth.

Responsibilities:

- users
- artist profiles
- artworks
- orders
- payments
- royalties
- provenance history
- ownership records
- blockchain transactions
- admin reviews
- audit logs
- AI-derived metadata references

pgvector supports early semantic search, visual similarity, and related artwork recommendations. Search can later move to OpenSearch, Elasticsearch, or dedicated vector infrastructure when query complexity or volume requires it.

## Queues And Workers

Redis and BullMQ provide asynchronous workflow execution.

Worker responsibilities:

- AI tagging
- embedding generation
- search indexing
- visual similarity processing
- blockchain transaction monitoring
- payment confirmation
- notification delivery
- forecasting jobs
- retry and reconciliation workflows

Async boundaries are core to the architecture because AI, payments, and blockchain operations are slower and less predictable than normal request-response API flows.

## Blockchain Layer

The blockchain layer uses Solidity contracts, OpenZeppelin standards, and Ethers.js or Viem for backend interaction.

Responsibilities:

- NFT minting
- ownership verification
- provenance anchoring
- royalty rule enforcement
- transfer events
- resale tracking
- contract event indexing

The marketplace does not query the chain for every user request. Blockchain events are indexed into the operational database and exposed through normal APIs.

## Repository Strategy

The repository is organized as a monorepo.

Representative structure:

```text
/apps
  /web
  /api
  /ai-service
  /worker

/packages
  /shared-types
  /shared-utils
  /blockchain-sdk
  /ui
```

This structure keeps shared types, blockchain clients, UI primitives, and domain contracts close enough for fast iteration while retaining clear ownership boundaries.

## Deployment Strategy

The MVP deployment model is Docker-based.

Primary infrastructure:

- containerized web, API, AI, and worker processes
- managed PostgreSQL
- managed Redis
- Cloudinary
- CI/CD through GitHub Actions or GitLab CI
- deployment to a VPS, Render, Railway, Fly.io, DigitalOcean, or equivalent managed environment

Kubernetes is a later-stage option and is not part of the initial operating model.

## Scaling Strategy

Scaling is progressive and domain-driven.

Initial scaling posture:

- keep the marketplace API simple and fast
- move AI, blockchain, indexing, and notification work into queues
- scale workers horizontally
- cache expensive reads
- use pgvector and indexed metadata for discovery
- isolate blockchain failures from commerce workflows

Later scaling posture:

- split operationally heavy domains into services
- introduce dedicated search infrastructure
- add read replicas and distributed cache patterns
- deploy dedicated AI inference infrastructure
- introduce Kubernetes when traffic, team size, or operational complexity justifies it

## Architecture Position

The architecture starts as a modular monorepo with clean domain boundaries, isolated AI and blockchain workloads, asynchronous background processing, and progressive service extraction only when operational evidence requires it.
