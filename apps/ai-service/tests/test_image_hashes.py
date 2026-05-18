from fastapi.testclient import TestClient

from app.main import app, image_hash_service
from app.schemas.images import ImageHashResponse


def test_image_hash_endpoint_returns_expected_schema(monkeypatch) -> None:
    async def fake_generate(image_url: str) -> ImageHashResponse:
        assert image_url == "https://cdn.afrotrace.test/artworks/mask.jpg"
        return ImageHashResponse(
            sha256_hash="a" * 64,
            perceptual_hash="f0e1d2c3b4a59687",
            average_hash="ffeeddccbbaa9988",
            difference_hash="0011223344556677",
            width=1200,
            height=1600,
            mime_type="image/jpeg",
            file_size_bytes=382112,
        )

    monkeypatch.setattr(image_hash_service, "generate", fake_generate)
    client = TestClient(app)

    response = client.post(
        "/images/hashes",
        json={"image_url": "https://cdn.afrotrace.test/artworks/mask.jpg"},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["sha256_hash"] == "a" * 64
    assert payload["width"] == 1200
    assert payload["file_size_bytes"] == 382112


def test_image_hash_endpoint_rejects_invalid_payload() -> None:
    client = TestClient(app)

    response = client.post("/images/hashes", json={"image_url": "not-a-url"})

    assert response.status_code == 422
