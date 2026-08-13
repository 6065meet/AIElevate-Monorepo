"""Configuration settings for the service using Pydantic and environment variables."""

from dotenv import load_dotenv
from pydantic import model_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    SERVICE_NAME: str = "service-ai-llm"

    load_dotenv()
    VLLM_API_URL: str | None = (
        "https://qwen3-32b-aworld-fxajp.eastus2.inference.ml.azure.com/v1"
    )
    CHAT_OPENAI_API_KEY: str = "openai_key_here"
    GPT_MODEL_NAME: str = "inclusionAI/Qwen3-32B-AWorld"
    UPSTREAM_TIMEOUT: int = 300  # 5 minutes
    LLM_THROTTLE_CAP: int = 40
    LLM_THROTTLE_FLOOR: int = 5
    LLM_THROTTLE_DECREASE_FACTOR: float = 0.75
    LLM_THROTTLE_INCREASE_STEP: int = 2
    LLM_THROTTLE_RECOVERY_INTERVAL_SEC: int = 30
    LLM_THROTTLE_COOLDOWN_SEC: int = 60

    @model_validator(mode="after")
    def validate_throttle_settings(self):
        """Validate throttle parameters for safe startup defaults and overrides."""
        if self.LLM_THROTTLE_CAP < 1:
            raise ValueError("LLM_THROTTLE_CAP must be >= 1")
        if self.LLM_THROTTLE_FLOOR < 1:
            raise ValueError("LLM_THROTTLE_FLOOR must be >= 1")
        if self.LLM_THROTTLE_FLOOR > self.LLM_THROTTLE_CAP:
            raise ValueError("LLM_THROTTLE_FLOOR must be <= LLM_THROTTLE_CAP")
        if not 0 < self.LLM_THROTTLE_DECREASE_FACTOR < 1:
            raise ValueError("LLM_THROTTLE_DECREASE_FACTOR must be > 0 and < 1")
        if self.LLM_THROTTLE_INCREASE_STEP < 1:
            raise ValueError("LLM_THROTTLE_INCREASE_STEP must be >= 1")
        if self.LLM_THROTTLE_RECOVERY_INTERVAL_SEC < 1:
            raise ValueError("LLM_THROTTLE_RECOVERY_INTERVAL_SEC must be >= 1")
        if self.LLM_THROTTLE_COOLDOWN_SEC < 1:
            raise ValueError("LLM_THROTTLE_COOLDOWN_SEC must be >= 1")
        return self

    class Config:
        """Pydantic configuration class to specify the environment file."""

        env_file = ".env"


settings = Settings()
