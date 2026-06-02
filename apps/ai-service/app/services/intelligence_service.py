from app.schemas.intelligence import PricingConfidenceRequest, PricingConfidenceResponse


class IntelligenceService:
    def pricing_confidence(self, request: PricingConfidenceRequest) -> PricingConfidenceResponse:
        score = min(1.0, request.sales_count * 0.25 + request.comparable_count * 0.1)
        reason_codes: list[str] = []

        if request.sales_count:
            reason_codes.append("recent_sales")
        if request.comparable_count:
            reason_codes.append("listing_comparables")
        if request.price_variance_ratio > 0.5:
            score = max(0.0, score - 0.2)
            reason_codes.append("wide_price_variance")
        if not reason_codes:
            reason_codes.append("insufficient_market_activity")

        confidence = "high" if score >= 0.75 else "medium" if score >= 0.35 else "low"
        return PricingConfidenceResponse(confidence=confidence, score=round(score, 4), reason_codes=reason_codes)
