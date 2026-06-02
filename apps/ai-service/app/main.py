from fastapi import FastAPI
from pydantic import BaseModel

from app.settings import settings
from app.schemas.embeddings import EmbeddingResponse, ImageEmbeddingRequest, TextEmbeddingRequest
from app.schemas.images import ImageHashRequest, ImageHashResponse
from app.schemas.intelligence import PricingConfidenceRequest, PricingConfidenceResponse
from app.schemas.metadata import MetadataSuggestionRequest, MetadataSuggestionResponse
from app.schemas.rerank import RerankRequest, RerankResponse
from app.services.embedding_provider import (
    IMAGE_EMBEDDING_MODEL,
    TEXT_EMBEDDING_MODEL,
    EmbeddingProvider,
    ModelEmbeddingProvider,
)
from app.services.tagging_service import TaggingService
from app.services.image_hash_service import ImageHashService
from app.services.intelligence_service import IntelligenceService
from app.services.rerank_service import RerankService

app = FastAPI(title="AfroTrace AI Service")
embedding_provider: EmbeddingProvider = ModelEmbeddingProvider(
    text_model_name=settings.text_embedding_model,
    image_model_name=settings.image_embedding_model,
    enable_local_models=settings.enable_local_models,
)
tagging_service = TaggingService()
image_hash_service = ImageHashService()
intelligence_service = IntelligenceService()
rerank_service = RerankService()


class HealthResponse(BaseModel):
    status: str
    service: str


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok", service="ai-service")


@app.post("/embeddings/text", response_model=EmbeddingResponse)
def text_embedding(request: TextEmbeddingRequest) -> EmbeddingResponse:
    embedding = embedding_provider.embed_text(request.text)
    return EmbeddingResponse(
        embedding=embedding,
        model=settings.text_embedding_model or TEXT_EMBEDDING_MODEL,
        dimension=len(embedding),
    )


@app.post("/embeddings/image", response_model=EmbeddingResponse)
def image_embedding(request: ImageEmbeddingRequest) -> EmbeddingResponse:
    embedding = embedding_provider.embed_image(str(request.image_url))
    return EmbeddingResponse(
        embedding=embedding,
        model=settings.image_embedding_model or IMAGE_EMBEDDING_MODEL,
        dimension=len(embedding),
    )


@app.post("/metadata/suggest", response_model=MetadataSuggestionResponse)
def suggest_metadata(request: MetadataSuggestionRequest) -> MetadataSuggestionResponse:
    return tagging_service.suggest(request)


@app.post("/images/hashes", response_model=ImageHashResponse)
async def image_hashes(request: ImageHashRequest) -> ImageHashResponse:
    return await image_hash_service.generate(str(request.image_url))


@app.post("/intelligence/pricing-confidence", response_model=PricingConfidenceResponse)
def pricing_confidence(request: PricingConfidenceRequest) -> PricingConfidenceResponse:
    return intelligence_service.pricing_confidence(request)


@app.post("/rerank/artworks", response_model=RerankResponse)
def rerank_artworks(request: RerankRequest) -> RerankResponse:
    return rerank_service.rerank(request)
