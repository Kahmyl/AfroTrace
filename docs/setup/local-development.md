# Local Development

Install dependencies:

```sh
pnpm install
```

Start the full local system through Docker:

```sh
docker compose up --build
```

The Compose Node services bind-mount the repository into `/workspace` and keep container-owned `node_modules` in named volumes. This keeps Docker development aligned with local edits while avoiding host/container dependency drift.

The local blockchain stack is part of Compose. `blockchain-node` exposes Hardhat at `http://localhost:8545`, and `blockchain-deploy` deploys `AfroTraceArtwork` before API/worker start. The deployment is persisted to `blockchain/deployments/localhost.json`; leave `CONTRACT_ADDRESS` empty locally unless you intentionally want to override that generated address.

Health checks:

- Web: `http://localhost:5174`
- Web when run directly with Vite: `http://localhost:5175`
- API: `http://localhost:3000/api/v1/health`
- AI service: `http://localhost:8000/health`

Development seed data is defined in `apps/api/src/database/seeds/development/demo-marketplace.seed.ts` and can be applied with:

```sh
pnpm --filter @afrotrace/api seed:dev
```

The seed currently covers one admin user, one demo artist, one demo buyer, one sample artwork, and one sample provenance record. It is deterministic setup data only.

## Cloudinary

Artwork media records store Cloudinary-style metadata: `cloudinaryPublicId`, `secureUrl`, `thumbnailUrl`, `format`, `width`, `height`, and `resourceType`.

Set these variables when integrating a real Cloudinary account:

```sh
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

The API exposes `POST /api/v1/storage/cloudinary/signature` for authenticated artists and admins. It returns a signed upload payload for the `afrotrace/artworks` folder without exposing `CLOUDINARY_API_SECRET`. The artist dashboard uses that signature to upload selected image files directly to Cloudinary, then sends the returned media metadata to `POST /api/v1/artworks`.

For local demo data, the seed uses public image URLs so the marketplace renders without requiring a Cloudinary account. For production, artists should only attach URLs produced by your trusted Cloudinary upload flow.
