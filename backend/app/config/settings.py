import os
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./kalagiri.db"
    SUPABASE_URL: str = ""
    SUPABASE_KEY: str = ""
    GEMINI_API_KEY: str = ""
    GROQ_API_KEY: str = ""
    JWT_SECRET: str = "dev_secret_key_kalagiri_change_in_production_12345"
    JWT_EXPIRY_MINUTES: int = 1440
    STORAGE_BACKEND: str = "local"  # "local" | "supabase"
    MAX_IMAGE_SIZE_MB: int = 10
    MAX_AUDIO_SIZE_MB: int = 15
    REGIONAL_DAILY_WAGE: float = 400.0
    UPLOAD_DIR: str = "uploads"
    CORS_ORIGINS: list[str] = [
        "https://kala-sathi.vercel.app",
        "capacitor://localhost",
        "https://localhost",
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:8000",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:8000",
    ]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()
