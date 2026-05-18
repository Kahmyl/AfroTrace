from abc import ABC, abstractmethod
from functools import cached_property
from hashlib import sha256
from math import sqrt


TEXT_EMBEDDING_MODEL = "sentence-transformers/all-MiniLM-L6-v2"
IMAGE_EMBEDDING_MODEL = "openai/clip-vit-base-patch32"


class EmbeddingProvider(ABC):
    @abstractmethod
    def embed_text(self, text: str) -> list[float]:
        raise NotImplementedError

    @abstractmethod
    def embed_image(self, image_url: str) -> list[float]:
        raise NotImplementedError


class ModelEmbeddingProvider(EmbeddingProvider):
    def __init__(
        self,
        text_model_name: str = TEXT_EMBEDDING_MODEL,
        image_model_name: str = IMAGE_EMBEDDING_MODEL,
        enable_local_models: bool = False,
    ) -> None:
        self.text_model_name = text_model_name
        self.image_model_name = image_model_name
        self.enable_local_models = enable_local_models

    @cached_property
    def text_model(self):
        from sentence_transformers import SentenceTransformer

        return SentenceTransformer(self.text_model_name)

    def embed_text(self, text: str) -> list[float]:
        if not self.enable_local_models:
            return deterministic_embedding(f"{self.text_model_name}:{text}", 384)

        try:
            embedding = self.text_model.encode(text)
            return embedding.tolist()
        except Exception:
            return deterministic_embedding(text, 384)

    def embed_image(self, image_url: str) -> list[float]:
        return deterministic_embedding(f"{self.image_model_name}:{image_url}", 512)


def deterministic_embedding(value: str, dimension: int) -> list[float]:
    seed = sha256(value.encode("utf-8")).digest()
    output: list[float] = []
    counter = 0

    while len(output) < dimension:
        digest = sha256(seed + counter.to_bytes(4, "big")).digest()
        output.extend(((byte / 127.5) - 1.0) for byte in digest)
        counter += 1

    vector = output[:dimension]
    norm = sqrt(sum(component * component for component in vector)) or 1.0
    return [component / norm for component in vector]
