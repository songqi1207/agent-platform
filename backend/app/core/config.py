import os


class Settings:
    app_name: str = os.getenv("APP_NAME", "Mini Agent Platform")
    app_env: str = os.getenv("APP_ENV", "dev")
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./agent_platform.db")
    data_dir: str = os.getenv("DATA_DIR", "./data")
    rag_chunk_size: int = int(os.getenv("RAG_CHUNK_SIZE", "500"))
    rag_chunk_overlap: int = int(os.getenv("RAG_CHUNK_OVERLAP", "50"))
    llm_provider: str = os.getenv("LLM_PROVIDER", "mock")
    llm_api_base: str = os.getenv("LLM_API_BASE", "https://api.openai.com/v1")
    llm_api_key: str = os.getenv("LLM_API_KEY", "")


settings = Settings()
