"""
Central configuration — loaded from environment variables or .env file.
All Redis connection details and stream names live here so nothing is
hardcoded across the service layer.
"""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Redis connection
    redis_url: str = "redis://localhost:6379/0"

    # Stream names — agreed with Data Engineering as the join point
    task_stream: str = "hitl:tasks"
    result_stream: str = "hitl:results"

    # Consumer group names
    task_consumer_group: str = "hitl-workers"
    result_consumer_group: str = "hitl-reviewers"

    # HITL pause/resume key pattern — keyed by task ID
    # e.g.  hitl:pause:task-abc123  →  "1" means paused
    hitl_pause_key_prefix: str = "hitl:pause:"

    # How long (ms) XREADGROUP blocks waiting for new messages
    stream_block_ms: int = 5000

    # LLM model used by CrewAI agents
    openai_model: str = "gpt-4o-mini"


# Singleton — import this everywhere
settings = Settings()
