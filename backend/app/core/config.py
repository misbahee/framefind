from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    DATABASE_URL: str

    CLERK_SECRET_KEY: str = ""

    S3_ENDPOINT_URL: str = "http://localhost:9000"
    S3_PUBLIC_ENDPOINT_URL: str = "http://localhost:9000"
    S3_ACCESS_KEY_ID: str = "rustfsadmin"
    S3_SECRET_ACCESS_KEY: str = "rustfsadmin"
    S3_BUCKET_NAME: str = "framefind-photos"
    S3_REGION: str = "us-east-1"

    FRONTEND_URL: str = "http://localhost:5173"
    BACKEND_URL: str = "http://localhost:8000"

    BROKER_URL: str = "redis://localhost:6379/0"

    SIMILARITY_THRESHOLD: float = 0.65
    MAX_SELFIE_SIZE: int = 10485760

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env",
        extra="ignore",
    )


settings = Settings()
