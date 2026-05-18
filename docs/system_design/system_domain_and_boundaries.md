# System Domain And Boundaries

AfroTrace is structured as an AI-enabled art marketplace with blockchain-backed trust infrastructure. The system separates marketplace operations, AI intelligence, search, provenance, blockchain coordination, payments, and internal operations into clear ownership domains.

The domain model keeps high-change product workflows off-chain while isolating trust-critical blockchain interactions behind dedicated coordination boundaries.

## Marketplace Domain

The marketplace domain owns the core commerce experience.

Primary responsibilities:

- user accounts
- artist and buyer roles
- artist profiles
- artwork listings
- carts and orders
- inventory and listing state
- reviews and buyer feedback
- admin approval hooks

This domain is primarily off-chain. It requires low latency, flexible querying, mutable business state, and direct integration with payments, search, moderation, and user-facing workflows.

## AI And Intelligence Domain

The AI and intelligence domain owns model-assisted workflows and derived intelligence.

Primary responsibilities:

- semantic search support
- visual search support
- artwork auto-tagging
- recommendation signals
- dynamic pricing signals
- demand forecasting
- fraud and anomaly detection signals
- provenance scoring signals

This domain is off-chain. AI workloads depend on private datasets, embeddings, model iteration, background processing, and compute patterns that are not suitable for smart contracts.

## Search And Discovery Domain

The search and discovery domain owns artwork retrieval, ranking, filtering, and recommendation presentation.

Primary responsibilities:

- keyword search
- vector search
- metadata filters
- ranking and relevance scoring
- personalized recommendations
- similar artwork discovery
- searchable index freshness

Search is separated from the core marketplace because its latency, indexing, ranking, and scaling profile differs from transactional commerce workflows.

## Provenance And Verification Domain

The provenance and verification domain owns authenticity, identity-backed trust, and artwork history.

Primary responsibilities:

- artist verification
- artwork authenticity review
- metadata validation
- duplicate detection
- ownership history
- provenance records
- verification state
- provenance anchoring references

This domain bridges off-chain business verification and on-chain trust records. The operational provenance record remains queryable off-chain, while hashes and ownership anchors provide tamper-resistant verification.

## Blockchain Domain

The blockchain domain owns wallet, token, contract, and chain-event coordination.

Primary responsibilities:

- wallet linking
- wallet ownership verification
- NFT minting
- ownership transfer coordination
- royalty rule registration
- smart contract interaction
- blockchain transaction lifecycle tracking
- contract event indexing

This domain is isolated from the rest of the platform so blockchain latency, transaction failures, RPC provider outages, and chain congestion do not directly destabilize marketplace workflows.

## Payment And Royalty Domain

The payment and royalty domain owns monetary transactions, settlement records, and artist compensation.

Primary responsibilities:

- primary sales
- resale payments
- payment confirmation
- platform fee calculation
- artist royalty calculation
- seller payouts
- refunds
- settlement records
- royalty ledger records

Royalty execution may be enforced through smart contracts where appropriate, but the platform maintains an off-chain business ledger for reconciliation, reporting, support, and operational recovery.

## Operations And Administration Domain

The operations and administration domain owns human review, internal control, and platform oversight.

Primary responsibilities:

- artist approval
- artwork moderation
- dispute review
- fraud review
- manual operational overrides
- audit logs
- platform metrics
- internal support workflows

AI and blockchain systems provide evidence and automation, but they do not replace human review for authenticity, fraud, escalation, and dispute handling.

## Boundary Principle

Marketplace, AI, payments, search, and operations remain off-chain. Blockchain is limited to verifiable trust, ownership, provenance anchors, royalty enforcement, and contract event history.
