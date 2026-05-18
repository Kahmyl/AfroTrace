# AI Service

The AI service is a FastAPI app with Pydantic settings validation.

Default model names:

- text embeddings: `sentence-transformers/all-MiniLM-L6-v2`
- image embeddings: `openai/clip-vit-base-patch32`

Model access is behind the embedding provider interface so stronger hosted or paid models can be swapped later without changing callers.

The AI service health check is available at `/health`.
