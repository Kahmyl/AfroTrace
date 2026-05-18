# Environment

Environment files are provided for example, development, test, and production settings:

- `.env.example`
- `.env.development`
- `.env.test`
- `.env.production`

The Node runtime validates required API settings with Zod at startup. The worker validates its Redis and AI service settings with Zod. The AI service validates its runtime settings with Pydantic settings.

Required runtime values:

- `DATABASE_URL`
- `REDIS_URL`
- `JWT_SECRET`
- `BLOCKCHAIN_RPC_URL`
- `AI_SERVICE_URL`

Optional or deployment-specific values:

- `PORT`
- `CORS_ORIGINS`
- `JWT_ACCESS_TOKEN_TTL`
- `JWT_REFRESH_TOKEN_TTL`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `BLOCKCHAIN_PRIVATE_KEY`
- `CONTRACT_ADDRESS`

Real secrets must not be committed.
