from fastapi.testclient import TestClient

from app.main import app


def test_text_embedding_returns_384_dimensions() -> None:
    client = TestClient(app)

    response = client.post("/embeddings/text", json={"text": "Yoruba wooden mask"})

    assert response.status_code == 200
    payload = response.json()
    assert payload["dimension"] == 384
    assert len(payload["embedding"]) == 384
    assert payload["model"] == "sentence-transformers/all-MiniLM-L6-v2"


def test_image_embedding_returns_512_dimensions() -> None:
    client = TestClient(app)

    response = client.post(
        "/embeddings/image",
        json={"image_url": "https://cdn.afrotrace.test/artworks/mask.jpg"},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["dimension"] == 512
    assert len(payload["embedding"]) == 512
    assert payload["model"] == "openai/clip-vit-base-patch32"


def test_invalid_text_embedding_payload_is_rejected() -> None:
    client = TestClient(app)

    response = client.post("/embeddings/text", json={"text": ""})

    assert response.status_code == 422
