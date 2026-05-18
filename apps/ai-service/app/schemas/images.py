from pydantic import BaseModel, HttpUrl


class ImageHashRequest(BaseModel):
    image_url: HttpUrl


class ImageHashResponse(BaseModel):
    sha256_hash: str
    perceptual_hash: str | None
    average_hash: str | None
    difference_hash: str | None
    width: int | None
    height: int | None
    mime_type: str | None
    file_size_bytes: int | None
