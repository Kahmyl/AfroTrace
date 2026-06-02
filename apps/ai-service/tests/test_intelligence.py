from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_pricing_confidence_returns_bounded_signal() -> None:
    response = client.post(
        "/intelligence/pricing-confidence",
        json={"comparable_count": 4, "sales_count": 2, "price_variance_ratio": 0.2},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["confidence"] in {"medium", "high"}
    assert 0 <= payload["score"] <= 1
    assert "recent_sales" in payload["reason_codes"]


def test_pricing_confidence_handles_no_data() -> None:
    response = client.post(
        "/intelligence/pricing-confidence",
        json={"comparable_count": 0, "sales_count": 0, "price_variance_ratio": 0},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["confidence"] == "low"
    assert payload["reason_codes"] == ["insufficient_market_activity"]
