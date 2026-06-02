import re
from collections.abc import Iterable

from app.schemas.rerank import RerankArtwork, RerankRequest, RerankResponse, RerankScore


MODEL_NAME = "cross_encoder_artwork_rerank_v1"
MODEL_VERSION = "1"


class RerankService:
    def rerank(self, request: RerankRequest) -> RerankResponse:
        scores = [self._score_candidate(request, candidate) for candidate in request.candidates]
        return RerankResponse(model=MODEL_NAME, version=MODEL_VERSION, scores=scores)

    def _score_candidate(self, request: RerankRequest, candidate: RerankArtwork) -> RerankScore:
        if request.task == "semantic_search":
            context_terms = self._tokens([request.query or ""])
            candidate_terms = self._artwork_tokens(candidate)
            overlap = self._overlap_score(context_terms, candidate_terms)
            relevance = self._blend(candidate.deterministic_score, overlap, 0.45, 0.55)
            confidence = 0.72 if overlap > 0 else 0.58
            reason_codes = ["query_candidate_overlap"] if overlap > 0 else ["deterministic_prior"]
        else:
            source_terms = self._artwork_tokens(request.source_artwork) if request.source_artwork else set()
            candidate_terms = self._artwork_tokens(candidate)
            overlap = self._overlap_score(source_terms, candidate_terms)
            relevance = self._blend(candidate.deterministic_score, overlap, 0.5, 0.5)
            confidence = 0.7 if overlap > 0 else 0.56
            reason_codes = ["source_candidate_overlap"] if overlap > 0 else ["deterministic_prior"]

        return RerankScore(
            id=candidate.id,
            model_relevance_score=round(max(0, min(1, relevance)), 6),
            confidence=confidence,
            reason_codes=reason_codes,
        )

    def _artwork_tokens(self, artwork: RerankArtwork | None) -> set[str]:
        if artwork is None:
            return set()
        return self._tokens(
            [
                artwork.title,
                artwork.description or "",
                artwork.story or "",
                artwork.culture or "",
                artwork.origin_country or "",
                artwork.origin_region or "",
                artwork.materials or "",
                " ".join(artwork.categories),
                " ".join(artwork.ai_tags),
            ]
        )

    def _tokens(self, values: Iterable[str]) -> set[str]:
        text = " ".join(values).lower()
        return {token for token in re.split(r"[^a-z0-9]+", text) if len(token) >= 3}

    def _overlap_score(self, left: set[str], right: set[str]) -> float:
        if not left or not right:
            return 0
        return len(left & right) / len(left)

    def _blend(self, deterministic_score: float, relevance_score: float, deterministic_weight: float, relevance_weight: float) -> float:
        return deterministic_score * deterministic_weight + relevance_score * relevance_weight
