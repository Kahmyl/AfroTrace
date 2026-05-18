# Domain Contracts

Shared domain state enums live in `packages/shared-types/src/index.ts`.

Artwork states:

- `draft`
- `pending_review`
- `approved`
- `rejected`
- `minted`
- `listed`
- `sold`

AI processing states:

- `pending`
- `processing`
- `completed`
- `failed`

Blockchain transaction states:

- `pending`
- `submitted`
- `confirmed`
- `failed`
- `reverted`

Royalty states:

- `pending`
- `calculated`
- `paid`
- `failed`

Domain event names are also centralized in `packages/shared-types` and include artwork creation, AI processing, embedding generation, approval, minting, blockchain transaction submission and confirmation, and royalty payment.

Audit action names are centralized for artist verification, artwork approval or rejection, metadata updates, ownership changes, royalty calculation, and admin overrides.
