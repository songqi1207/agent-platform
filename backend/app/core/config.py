import os
from pathlib import Path

from dotenv import load_dotenv


ROOT_DIR = Path(__file__).resolve().parents[3]
DEFAULT_CONFIG_DIR = ROOT_DIR / "config"
CONFIG_DIR = Path(os.getenv("CONFIG_DIR", DEFAULT_CONFIG_DIR))

BASE_ENV_FILE = CONFIG_DIR / ".env"
LOCAL_ENV_FILE = CONFIG_DIR / ".env.local"
CUSTOM_ENV_FILE = os.getenv("BACKEND_ENV_FILE", "")

if BASE_ENV_FILE.exists():
    load_dotenv(BASE_ENV_FILE)

if LOCAL_ENV_FILE.exists():
    load_dotenv(LOCAL_ENV_FILE, override=True)

if CUSTOM_ENV_FILE:
    custom_env_path = Path(CUSTOM_ENV_FILE)
    if custom_env_path.exists():
        load_dotenv(custom_env_path, override=True)


class Settings:
    app_name: str = os.getenv("APP_NAME", "Mini Agent Platform")
    app_env: str = os.getenv("APP_ENV", "dev")
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./agent_platform.db")
    data_dir: str = os.getenv("DATA_DIR", "./data")
    rag_chunk_size: int = int(os.getenv("RAG_CHUNK_SIZE", "500"))
    rag_chunk_overlap: int = int(os.getenv("RAG_CHUNK_OVERLAP", "50"))
    llm_provider: str = os.getenv("LLM_PROVIDER", "mock")
    llm_runtime: str = os.getenv("LLM_RUNTIME", "native")
    llm_api_base: str = os.getenv("LLM_API_BASE", "https://api.openai.com/v1")
    llm_api_key: str = os.getenv("LLM_API_KEY", "")
    workflow_runtime: str = os.getenv("WORKFLOW_RUNTIME", "native")
    config_dir: str = str(CONFIG_DIR)
    base_env_file: str = str(BASE_ENV_FILE)
    local_env_file: str = str(LOCAL_ENV_FILE)
    backend_env_file: str = str(CUSTOM_ENV_FILE or LOCAL_ENV_FILE)


settings = Settings()
