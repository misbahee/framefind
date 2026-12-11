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
    CORS_ORIGINS: str = ""

    BROKER_URL: str = "redis://localhost:6379/0"

    SIMILARITY_THRESHOLD: float = 0.30
    MAX_SELFIE_SIZE: int = 10485760

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> list[str]:
        """Return normalized CORS origin URLs parsed from CORS_ORIGINS."""
        origins = [
            normalized
            for origin in self.CORS_ORIGINS.split(",")
            if (normalized := origin.strip().rstrip("/"))
        ]
        if "*" in origins:
            raise ValueError(
                "Wildcard '*' is not allowed in CORS_ORIGINS when credentials are enabled."
            )
        return origins


settings = Settings()
