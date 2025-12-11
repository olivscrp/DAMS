from pydantic_settings import BaseSettings
from pydantic import computed_field
from functools import lru_cache
from typing import Optional

class Settings(BaseSettings):
    # Individual DB settings
    DB_NAME: str = "DAMS"
    DB_USER: str = "postgres"
    DB_PASSWORD: str = ""
    DB_HOST: str = "localhost"
    DB_PORT: str = "5432"
    
    # Optional full URL (overrides individual settings if provided)
    DATABASE_URL: Optional[str] = None
    
    # JWT settings
    SECRET_KEY: str = "your-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    
    @computed_field
    @property
    def db_url(self) -> str:
        """Build database URL from individual settings or use DATABASE_URL if provided"""
        if self.DATABASE_URL:
            return self.DATABASE_URL
        return f"postgresql://{self.DB_USER}:{self.DB_PASSWORD}@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"
    
    class Config:
        env_file = ".env"
        extra = "ignore"  # Ignore extra env variables

@lru_cache()
def get_settings():
    return Settings()
