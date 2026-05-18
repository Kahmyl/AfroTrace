# Model Core Entities And Lifecycle Flows

AfroTrace models entities around business ownership, lifecycle state, consistency boundaries, and asynchronous workflow transitions. Entities are not only database tables; they represent durable business concepts that drive marketplace, AI, provenance, payment, and blockchain behavior.

## Core Entities

### User

The user entity represents platform identity.

User types:

- buyer
- artist
- admin

Responsibilities:

- authentication
- authorization
- wallet linking
- transaction visibility
- role-specific access

Relationships:

- artist profile
- wallets
- purchases
- orders
- owned artworks

### Artist Profile

The artist profile represents an artist's public and operational identity. It is separate from user identity because not every user is an artist and artist accounts require additional verification and commercial metadata.

Fields:

- biography
- verification status
- region or cultural context
- social links
- payout settings
- royalty configuration

Lifecycle:

```text
Draft -> Submitted -> Verified -> Active -> Suspended
```

### Wallet

The wallet entity represents blockchain identity linked to a platform user.

Fields:

- wallet address
- chain
- ownership verification status
- linked user
- verification timestamp

Lifecycle:

```text
Unlinked -> Linked -> Verified -> Active
```

### Artwork

The artwork entity is the central marketplace and provenance object.

Fields:

- title
- description
- artist
- price
- metadata
- tags
- category
- image references
- ownership state
- provenance status
- mint status

Relationships:

- creator
- current owner
- ownership history
- blockchain token
- AI metadata
- recommendations
- orders

### Artwork Metadata

The artwork metadata entity stores structured and AI-derived attributes separately from the core artwork record.

Fields:

- AI tags
- embeddings
- classifications
- similarity vectors
- provenance score
- cultural attributes
- extracted image features
- model version references

This separation allows metadata regeneration and model-version changes without destabilizing the core artwork entity.

### Provenance Record

The provenance record tracks authenticity, verification, ownership, and anchoring history.

Fields:

- creator
- timestamps
- verification records
- transfer history
- blockchain references
- metadata hashes
- review evidence

Lifecycle:

```text
Created -> Verified -> Anchored -> Updated
```

### NFT / Token

The NFT or token entity represents the platform's off-chain mapping to an on-chain asset.

Fields:

- token ID
- contract address
- chain
- owner wallet
- mint transaction hash
- metadata URI
- current token state

### Order

The order entity represents a commercial transaction.

Fields:

- buyer
- seller
- artwork
- payment status
- settlement status
- ownership transfer state

Lifecycle:

```text
Pending -> Paid -> Processing -> Completed
Pending -> Failed
Paid -> Refunded
```

### Royalty Transaction

The royalty transaction entity tracks artist compensation from resale activity.

Fields:

- original artist
- resale transaction
- royalty percentage
- payout amount
- payment reference
- blockchain transaction reference

### AI Processing Job

The AI processing job entity tracks asynchronous enrichment work.

Job types:

- embedding generation
- visual indexing
- auto-tagging
- recommendation updates
- provenance scoring
- fraud analysis

Lifecycle:

```text
Queued -> Processing -> Completed
Queued -> Processing -> Failed -> Retried
```

## Artwork Lifecycle

Artwork lifecycle states:

```text
Draft -> Review -> Published -> Minted -> Purchased -> Resold
```

### Draft

The artist uploads media, metadata, pricing, and narrative context.

System actions:

- store artwork record
- store media reference
- queue AI tagging
- create embeddings
- run fraud checks

### Review

Moderation and verification evaluate authenticity, policy compliance, duplicate risk, and metadata quality.

Possible outcomes:

- approved
- rejected
- flagged

### Published

Approved artwork becomes searchable and available through marketplace discovery.

Enabled surfaces:

- keyword search
- semantic search
- recommendations
- visual similarity
- listings

### Minted

The blockchain workflow anchors provenance and ownership.

Stored references:

- transaction hash
- token ID
- metadata hash
- creator wallet

### Purchased

The purchase workflow updates commercial and ownership state.

System actions:

- process payment
- update order state
- update ownership projection
- update provenance record
- trigger royalty logic when applicable

### Resold

The resale workflow supports secondary-market transactions.

System actions:

- create resale listing
- transfer ownership
- calculate royalty
- distribute payout
- update provenance chain

## Important Lifecycle Flows

### Artwork Upload Flow

1. Artist uploads artwork and metadata.
2. Media is stored.
3. Artwork record is created.
4. AI processing jobs are queued.
5. Metadata and embeddings are generated.
6. Moderation review is completed.
7. Artwork is published or rejected.
8. Optional minting anchors approved artwork on-chain.

### Search Flow

1. Buyer submits query and filters.
2. Semantic or vector search retrieves candidates.
3. Metadata filters are applied.
4. Ranking and recommendation signals are blended.
5. Artwork records are hydrated and returned.

### Purchase Flow

1. Buyer initiates purchase.
2. Payment is created.
3. Payment is confirmed.
4. Ownership transfer is initiated.
5. Blockchain transaction is submitted where applicable.
6. Provenance is updated.
7. Royalty and settlement records are created.

### Blockchain Sync Flow

1. Contract event is emitted.
2. Indexer detects the event.
3. Transaction is validated.
4. Ownership projection is updated.
5. Provenance record is updated.
6. Internal events refresh search and cache projections.

### AI Enrichment Flow

1. Artwork is created or updated.
2. Embeddings are generated.
3. Image classification runs.
4. Tags and derived metadata are generated.
5. Search vectors are updated.
6. Recommendation candidates are refreshed.

## Modeling Position

The entity model prioritizes lifecycle clarity, ownership boundaries, failure states, retries, asynchronous transitions, and consistency guarantees across marketplace, AI, payment, provenance, and blockchain workflows.
