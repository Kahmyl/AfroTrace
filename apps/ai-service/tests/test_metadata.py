from fastapi.testclient import TestClient

from app.main import app


def test_metadata_suggestion_returns_expected_schema() -> None:
    client = TestClient(app)

    response = client.post(
        "/metadata/suggest",
        json={
            "title": "Ancestral Spirit",
            "description": "A hand-carved wooden mask inspired by Yoruba ceremonial traditions.",
            "category": "sculpture",
            "artist_region": "Nigeria",
            "artist_culture": "Yoruba",
            "materials": ["wood", "pigment"],
            "themes": ["ancestry", "spirituality"],
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert "wood" in payload["materials"]
    assert "Yoruba" in payload["culture_hints"]
    assert 0 <= payload["confidence_score"] <= 1
    assert payload["model"] == "rule_taxonomy_v1"
