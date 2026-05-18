# On-Chain Vs Off-Chain Responsibilities

AfroTrace uses blockchain selectively. Operational marketplace workflows remain off-chain, while trust-critical ownership, provenance anchors, royalty rules, and contract events are recorded on-chain.

This separation controls cost, latency, reliability, user experience, and engineering complexity.

## Separation Principle

On-chain records are limited to data that requires immutability, public verification, decentralized ownership, or trust minimization.

Off-chain systems own data and workflows that require low latency, flexible querying, privacy, frequent updates, internal business logic, or heavy computation.

## Off-Chain Responsibilities

Off-chain systems include the NestJS API, PostgreSQL, Redis, queues, workers, AI services, media storage, and search indexes.

### Marketplace Operations

Off-chain marketplace responsibilities:

- user authentication
- artist profiles
- artwork management
- carts
- checkout
- orders
- notifications
- messaging
- admin dashboards
- moderation workflows

These workflows change frequently, require low latency, and depend on flexible operational querying.

### AI Systems

Off-chain AI responsibilities:

- semantic search
- visual search
- embedding generation
- vector indexing
- recommendations
- auto-tagging
- forecasting
- fraud detection
- provenance scoring

AI workloads require large datasets, model iteration, compute-heavy processing, and private internal logic.

### Search And Indexing

Off-chain search responsibilities:

- PostgreSQL search
- pgvector search
- metadata indexing
- ranking
- caching
- filtering
- pagination

Search requires low-latency retrieval, complex ranking, fuzzy matching, vector similarity, and query-specific filtering.

### Media Storage

Off-chain media responsibilities:

- artwork images
- thumbnails
- optimized assets
- AI-generated previews
- temporary visual search references

Media is stored in Cloudinary, object storage, or CDN-backed storage. Only hashes, metadata URIs, or immutable references are candidates for on-chain anchoring.

### Operational And Analytics Data

Off-chain operational responsibilities:

- dashboards
- reporting
- metrics
- logs
- audit trails
- monitoring
- support workflows

Internal operational data remains private, queryable, and mutable where business processes require it.

## On-Chain Responsibilities

On-chain responsibilities are limited to externally verifiable trust records.

### Ownership Records

On-chain ownership records support:

- token ownership verification
- transfer history
- wallet-based ownership proof

Stored values include token identifiers, owner wallet references, and transfer events.

### Provenance Anchoring

On-chain provenance anchors support tamper-resistant authenticity checks.

Stored values may include:

- artwork metadata hash
- mint timestamp
- creator wallet
- provenance event references
- metadata URI

The full operational provenance record remains off-chain and is anchored by hashes or references.

### Royalty Rules

On-chain royalty rules support automatic artist compensation during resale workflows.

Stored values may include:

- artist royalty percentage
- creator wallet
- payout rule references
- resale event records

The platform also maintains an off-chain royalty ledger for reconciliation, reporting, and support.

### Smart Contract Events

Contracts emit events that backend indexers consume.

Representative events:

- `ArtworkMinted`
- `OwnershipTransferred`
- `RoyaltyPaid`
- `ArtworkSold`
- `ProvenanceUpdated`

The backend indexes these events into PostgreSQL and updates ownership, provenance, search, and cache projections.

## Hybrid Workflows

Several critical workflows span both off-chain and on-chain systems.

### Artwork Creation

Off-chain steps:

- upload image
- store media
- generate metadata
- run AI tagging
- run fraud and duplicate checks
- generate embeddings
- perform moderation

On-chain steps:

- mint NFT
- store metadata hash
- register creator
- emit mint event

### Purchase

Off-chain steps:

- checkout
- payment processing
- order management
- settlement tracking
- notification delivery

On-chain steps:

- ownership transfer
- royalty execution
- provenance anchor update
- transfer event emission

### Provenance Verification

Off-chain steps:

- artist identity validation
- AI verification
- duplicate detection
- metadata analysis
- admin review

On-chain steps:

- immutable provenance anchor
- ownership verification
- contract event history

## Operational Source Of Truth

The blockchain is not the operational database. PostgreSQL, backend services, and indexed blockchain data provide the operational source of truth for product workflows.

The chain provides external verification. The platform provides reliable user experience, supportability, reconciliation, and operational control.
