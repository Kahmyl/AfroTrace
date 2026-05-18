from app.schemas.metadata import MetadataSuggestionRequest, MetadataSuggestionResponse


MODEL_NAME = "rule_taxonomy_v1"


class TaggingService:
    def suggest(self, request: MetadataSuggestionRequest) -> MetadataSuggestionResponse:
        terms = [
            request.title,
            request.description or "",
            request.story or "",
            request.category or "",
            request.artist_culture or "",
            request.artist_region or "",
            request.artist_country or "",
            " ".join(request.materials),
            " ".join(request.themes),
        ]
        text = " ".join(terms).lower()

        taxonomy = {
            "mask": ["mask", "ceremonial"],
            "wood": ["wood", "carved"],
            "textile": ["textile", "woven"],
            "bronze": ["bronze", "metalwork"],
            "sculpture": ["sculpture"],
            "painting": ["painting"],
            "ancestry": ["ancestry"],
            "spiritual": ["spirituality"],
            "yoruba": ["Yoruba"],
            "akan": ["Akan"],
            "kente": ["Kente"],
        }

        tags = set[str]()
        culture_hints = set[str]()
        for key, values in taxonomy.items():
            if key in text:
                for value in values:
                    if value[:1].isupper():
                        culture_hints.add(value)
                    else:
                        tags.add(value)

        for material in request.materials:
            if material.strip():
                tags.add(material.strip().lower())

        themes = sorted({theme.strip().lower() for theme in request.themes if theme.strip()} | ({"spirituality"} if "spiritual" in text else set()))
        materials = sorted({material.strip().lower() for material in request.materials if material.strip()})
        style = request.category or ("sculpture" if "sculpture" in tags else None)

        if request.artist_culture:
            culture_hints.add(request.artist_culture)

        suggested_description = self._description(request, style, themes)
        confidence = 0.72 if tags or themes or materials else 0.55

        return MetadataSuggestionResponse(
            tags=sorted(tags)[:12],
            themes=themes[:8],
            materials=materials[:8],
            style=style,
            culture_hints=sorted(culture_hints)[:8],
            suggested_description=suggested_description,
            confidence_score=confidence,
            model=MODEL_NAME,
        )

    def _description(
        self,
        request: MetadataSuggestionRequest,
        style: str | None,
        themes: list[str],
    ) -> str:
        subject = style or request.category or "artwork"
        theme_text = ", ".join(themes[:2]) if themes else "heritage and material expression"
        return f"A {subject} exploring {theme_text}."
