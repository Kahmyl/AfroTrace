# Database, Indexes, Caching, And Search Systems

AfroTrace uses PostgreSQL as the operational source of truth, pgvector for early semantic and visual search, Redis for caching and workflow acceleration, and indexed blockchain events for trust-critical chain data.

The design avoids live blockchain queries in user-facing flows and keeps derived AI/search data separate from transactional marketplace records.

## Primary Database

PostgreSQL stores the platform's source-of-truth operational data.

Primary data groups:

- users
- artist profiles
- artworks
- artwork media
- orders
- payments
- royalties
- provenance records
- ownership history
- blockchain transactions
- wallet links
- admin reviews
- audit logs

PostgreSQL remains the authoritative system for product workflows, reconciliation, support, and reporting.

## Core Tables

Representative tables:

- `users`
- `artist_profiles`
- `wallets`
- `artworks`
- `artwork_media`
- `artwork_ai_metadata`
- `orders`
- `payments`
- `royalties`
- `provenance_events`
- `ownership_records`
- `blockchain_transactions`
- `admin_reviews`
- `audit_logs`

The schema separates transactional entities from derived AI metadata and indexed blockchain state.

## AI Metadata Storage

AI-generated data is stored outside the main artwork table.

Stored AI metadata includes:

- tags
- categories
- style
- materials
- cultural origin
- confidence scores
- generated descriptions
- provenance scores
- pricing suggestions
- model and version references

This separation keeps artwork records stable while allowing AI outputs to be regenerated, versioned, audited, or replaced.

## Vector Search

pgvector supports initial semantic and visual search.

Embedding types:

- artwork description embeddings
- AI tag embeddings
- artist and story metadata embeddings
- artwork image embeddings

Representative tables:

- `artwork_text_embeddings`
- `artwork_image_embeddings`

Supported workflows:

- natural-language search
- visual similarity search
- related artwork recommendations
- recommendation candidate generation

## Search Indexing

The MVP search system uses PostgreSQL indexes and pgvector. Dedicated search infrastructure is introduced when ranking complexity, query volume, or indexing needs exceed PostgreSQL's practical limits.

Search capabilities:

- keyword search
- semantic search
- visual similarity
- metadata filters
- sorting
- ranking
- price ranges
- category, origin, and material filters
- availability filters

## Caching

Redis accelerates high-read and expensive workflows.

Cache candidates:

- homepage artwork collections
- trending artwork lists
- artist profile summaries
- search filter metadata
- recommendation results
- artwork detail projections
- blockchain transaction status summaries
- session data where appropriate

Sensitive payment and ownership state is cached only through short-lived, invalidation-aware projections. PostgreSQL remains authoritative for transactional decisions.

## Indexing Strategy

Indexes target high-frequency filters, joins, and lifecycle state checks.

Core indexes:

- `artworks.status`
- `artworks.artist_id`
- `artworks.price`
- `artworks.category`
- `artworks.created_at`
- `orders.user_id`
- `orders.status`
- `payments.status`
- `wallets.address`
- `blockchain_transactions.tx_hash`
- `blockchain_transactions.status`
- `ownership_records.artwork_id`
- `provenance_events.artwork_id`

Vector indexes are applied to embedding columns and combined with metadata filters for relevance and availability constraints.

## Blockchain Indexing

Blockchain data is indexed into PostgreSQL instead of queried live for every product request.

Indexed events:

- `ArtworkMinted`
- `ArtworkSold`
- `OwnershipTransferred`
- `RoyaltyPaid`
- `ProvenanceUpdated`

The indexer validates contract events, updates ownership and provenance projections, stores transaction lifecycle state, and emits internal events for cache and search invalidation.

## Search Flow

Natural-language search flow:

1. Receive query and filters.
2. Generate or retrieve the query embedding.
3. Search vector embeddings.
4. Apply metadata, status, and availability filters.
5. Rank results.
6. Hydrate artwork records from PostgreSQL.
7. Cache repeatable result projections where useful.

## Visual Search Flow

Visual search flow:

1. Store the temporary reference image.
2. Generate an image embedding.
3. Search artwork image embeddings.
4. Rank by visual similarity.
5. Apply status and availability filters.
6. Return hydrated artwork results.

## Cache Invalidation

Cache invalidation is event-driven.

Invalidation events:

- artwork updated
- artwork sold
- price changed
- verification status changed
- ownership changed
- blockchain transaction confirmed or failed
- AI metadata regenerated

Centralized invalidation prevents cache-clearing logic from being scattered across unrelated code paths.

## Data Position

PostgreSQL is the operational source of truth, pgvector powers early semantic and visual search, Redis supports fast reads and asynchronous workflows, and blockchain data is indexed into the database for reliable product access.
