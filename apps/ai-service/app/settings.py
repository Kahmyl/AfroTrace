from pydantic import AnyUrl, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: AnyUrl | None = Field(default=None, alias="DATABASE_URL")
    redis_url: AnyUrl | None = Field(default=None, alias="REDIS_URL")
    ai_service_url: AnyUrl = Field(default="http://localhost:8000", alias="AI_SERVICE_URL")
    text_embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    image_embedding_model: str = "openai/clip-vit-base-patch32"
    enable_local_models: bool = Field(default=False, alias="AI_ENABLE_LOCAL_MODELS")

    model_config = SettingsConfigDict(extra="ignore", populate_by_name=True)


settings = Settings()
