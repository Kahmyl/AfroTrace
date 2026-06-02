from typing import Literal

from pydantic import BaseModel, Field, model_validator


RerankTask = Literal["semantic_search", "similar_artworks"]


class RerankArtwork(BaseModel):
    id: str = Field(min_length=1, max_length=128)
    title: str = Field(min_length=1, max_length=220)
    description: str | None = Field(default=None, max_length=4000)
    story: str | None = Field(default=None, max_length=4000)
    culture: str | None = Field(default=None, max_length=160)
    origin_country: str | None = Field(default=None, max_length=100)
    origin_region: str | None = Field(default=None, max_length=100)
    materials: str | None = Field(default=None, max_length=240)
    categories: list[str] = Field(default_factory=list, max_length=12)
    ai_tags: list[str] = Field(default_factory=list, max_length=24)
    deterministic_score: float = Field(ge=0, le=1)


class RerankRequest(BaseModel):
    task: RerankTask
    query: str | None = Field(default=None, max_length=12000)
    source_artwork: RerankArtwork | None = None
    candidates: list[RerankArtwork] = Field(min_length=1, max_length=50)

    @model_validator(mode="after")
    def validate_task_context(self) -> "RerankRequest":
        if self.task == "semantic_search" and not self.query:
            raise ValueError("query is required for semantic_search rerank")
        if self.task == "similar_artworks" and self.source_artwork is None:
            raise ValueError("source_artwork is required for similar_artworks rerank")
        candidate_ids = [candidate.id for candidate in self.candidates]
        if len(candidate_ids) != len(set(candidate_ids)):
            raise ValueError("candidate ids must be unique")
        return self


class RerankScore(BaseModel):
    id: str
    model_relevance_score: float = Field(ge=0, le=1)
    confidence: float = Field(ge=0, le=1)
    reason_codes: list[str] = Field(default_factory=list, max_length=8)


class RerankResponse(BaseModel):
    model: str
    version: str
    scores: list[RerankScore]
