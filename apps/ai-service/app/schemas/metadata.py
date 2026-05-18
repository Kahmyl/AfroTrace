from pydantic import BaseModel, Field


class MetadataSuggestionRequest(BaseModel):
    title: str = Field(min_length=1, max_length=220)
    description: str | None = None
    story: str | None = None
    category: str | None = None
    artist_region: str | None = None
    artist_country: str | None = None
    artist_culture: str | None = None
    materials: list[str] = Field(default_factory=list)
    themes: list[str] = Field(default_factory=list)


class MetadataSuggestionResponse(BaseModel):
    tags: list[str]
    themes: list[str]
    materials: list[str]
    style: str | None
    culture_hints: list[str]
    suggested_description: str | None
    confidence_score: float = Field(ge=0, le=1)
    model: str
