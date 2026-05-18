import hashlib
from io import BytesIO

import httpx
from PIL import Image
from PIL import UnidentifiedImageError

try:
    import imagehash
except ImportError:  # pragma: no cover - local fallback only used if dependency is absent
    imagehash = None

from app.schemas.images import ImageHashResponse


class ImageHashService:
    async def generate(self, image_url: str) -> ImageHashResponse:
        async with httpx.AsyncClient(timeout=30, follow_redirects=True) as client:
            response = await client.get(image_url)
            response.raise_for_status()

        image_bytes = response.content
        sha256_hash = hashlib.sha256(image_bytes).hexdigest()

        try:
            image = Image.open(BytesIO(image_bytes)).convert("RGB")
        except UnidentifiedImageError:
            return ImageHashResponse(
                sha256_hash=sha256_hash,
                perceptual_hash=None,
                average_hash=None,
                difference_hash=None,
                width=None,
                height=None,
                mime_type=response.headers.get("content-type"),
                file_size_bytes=len(image_bytes),
            )

        if imagehash is None:
            perceptual_hash = average_hash = difference_hash = None
        else:
            perceptual_hash = str(imagehash.phash(image))
            average_hash = str(imagehash.average_hash(image))
            difference_hash = str(imagehash.dhash(image))

        return ImageHashResponse(
            sha256_hash=sha256_hash,
            perceptual_hash=perceptual_hash,
            average_hash=average_hash,
            difference_hash=difference_hash,
            width=image.width,
            height=image.height,
            mime_type=response.headers.get("content-type"),
            file_size_bytes=len(image_bytes),
        )
