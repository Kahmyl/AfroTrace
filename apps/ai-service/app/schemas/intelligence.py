from pydantic import BaseModel, Field


class PricingConfidenceRequest(BaseModel):
    comparable_count: int = Field(ge=0)
    sales_count: int = Field(ge=0)
    price_variance_ratio: float = Field(default=0, ge=0)


class PricingConfidenceResponse(BaseModel):
    confidence: str
    score: float
    reason_codes: list[str]
