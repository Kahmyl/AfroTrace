from pydantic import BaseModel, Field, HttpUrl


class TextEmbeddingRequest(BaseModel):
    text: str = Field(min_length=1, max_length=12000)


class ImageEmbeddingRequest(BaseModel):
    image_url: HttpUrl


class EmbeddingResponse(BaseModel):
    embedding: list[float]
    model: str
    dimension: int
