from fastapi.testclient import TestClient

from app.main import app


def test_rerank_artworks_returns_stable_scores() -> None:
    client = TestClient(app)

    response = client.post(
        "/rerank/artworks",
        json={
            "task": "semantic_search",
            "query": "spiritual Yoruba wood sculpture",
            "candidates": [
                {
                    "id": "art_1",
                    "title": "Ancestral Spirit",
                    "description": "A Yoruba wood sculpture",
                    "culture": "Yoruba",
                    "materials": "wood",
                    "categories": ["Sculpture"],
                    "ai_tags": ["spirituality"],
                    "deterministic_score": 0.7,
                }
            ],
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["model"] == "cross_encoder_artwork_rerank_v1"
    assert payload["version"] == "1"
    assert payload["scores"][0]["id"] == "art_1"
    assert 0 <= payload["scores"][0]["model_relevance_score"] <= 1
    assert 0 <= payload["scores"][0]["confidence"] <= 1


def test_rerank_rejects_too_many_candidates() -> None:
    client = TestClient(app)
    candidate = {
        "id": "art",
        "title": "Artwork",
        "deterministic_score": 0.5,
    }

    response = client.post(
        "/rerank/artworks",
        json={
            "task": "semantic_search",
            "query": "mask",
            "candidates": [{**candidate, "id": f"art_{index}"} for index in range(51)],
        },
    )

    assert response.status_code == 422


def test_rerank_requires_unique_candidate_ids() -> None:
    client = TestClient(app)

    response = client.post(
        "/rerank/artworks",
        json={
            "task": "semantic_search",
            "query": "mask",
            "candidates": [
                {"id": "art_1", "title": "Artwork", "deterministic_score": 0.5},
                {"id": "art_1", "title": "Artwork copy", "deterministic_score": 0.4},
            ],
        },
    )

    assert response.status_code == 422
