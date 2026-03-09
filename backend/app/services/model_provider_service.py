from sqlalchemy.orm import Session

from app.repositories.model_provider_repo import ModelProviderRepository
from app.schemas.model_provider import ModelProviderSetup, ProviderModelCreate, ProviderModelUpdate
from app.services.errors import ConflictError, NotFoundError


DEFAULT_PROVIDERS = [
    {
        "provider_key": "openai",
        "display_name": "OpenAI",
        "provider_type": "openai_compatible",
        "description": "OpenAI compatible chat and embedding models.",
        "api_base": "https://api.openai.com/v1",
        "capabilities_json": ["llm", "text_embedding", "moderation", "tts"],
    },
    {
        "provider_key": "anthropic",
        "display_name": "Anthropic",
        "provider_type": "openai_compatible",
        "description": "Claude models through a compatible gateway or proxy.",
        "api_base": "",
        "capabilities_json": ["llm"],
    },
    {
        "provider_key": "gemini",
        "display_name": "Gemini",
        "provider_type": "openai_compatible",
        "description": "Gemini models through a compatible gateway or proxy.",
        "api_base": "",
        "capabilities_json": ["llm", "text_embedding"],
    },
    {
        "provider_key": "xai",
        "display_name": "xAI",
        "provider_type": "openai_compatible",
        "description": "Grok models through a compatible gateway or proxy.",
        "api_base": "",
        "capabilities_json": ["llm"],
    },
    {
        "provider_key": "ollama",
        "display_name": "Ollama",
        "provider_type": "openai_compatible",
        "description": "Local or self-hosted Ollama with OpenAI-compatible endpoint.",
        "api_base": "http://localhost:11434/v1",
        "capabilities_json": ["llm", "text_embedding"],
    },
    {
        "provider_key": "siliconflow",
        "display_name": "SiliconFlow",
        "provider_type": "openai_compatible",
        "description": "Cloud provider with OpenAI-compatible API surface.",
        "api_base": "https://api.siliconflow.cn/v1",
        "capabilities_json": ["llm", "text_embedding", "rerank", "tts"],
    },
    {
        "provider_key": "deepseek",
        "display_name": "DeepSeek",
        "provider_type": "openai_compatible",
        "description": "DeepSeek chat models through official compatible API.",
        "api_base": "https://api.deepseek.com/v1",
        "capabilities_json": ["llm"],
    },
]


class ModelProviderService:
    def __init__(self, db: Session):
        self.repo = ModelProviderRepository(db)

    def ensure_builtin_providers(self) -> None:
        for item in DEFAULT_PROVIDERS:
            existing = self.repo.get_by_key(item["provider_key"])
            if existing:
                continue
            self.repo.create_provider(
                {
                    "provider_key": item["provider_key"],
                    "display_name": item["display_name"],
                    "provider_type": item["provider_type"],
                    "description": item["description"],
                    "api_base": item["api_base"],
                    "api_key": "",
                    "enabled": False,
                    "capabilities_json": item["capabilities_json"],
                }
            )

    @staticmethod
    def _is_provider_configured(provider) -> bool:
        api_key = str(provider.api_key or "").strip()
        api_base = str(provider.api_base or "").strip()
        if not provider.enabled:
            return False
        if api_key:
            return True
        return provider.provider_key == "ollama" and bool(api_base)

    @staticmethod
    def _provider_to_read_payload(provider) -> dict:
        return {
            "id": provider.id,
            "provider_key": provider.provider_key,
            "display_name": provider.display_name,
            "provider_type": provider.provider_type,
            "description": provider.description,
            "api_base": provider.api_base,
            "enabled": provider.enabled,
            "capabilities_json": provider.capabilities_json or [],
            "created_at": provider.created_at,
            "updated_at": provider.updated_at,
            "is_configured": ModelProviderService._is_provider_configured(provider),
            "models": list(provider.models or []),
        }

    def list_providers(self) -> list[dict]:
        self.ensure_builtin_providers()
        return [self._provider_to_read_payload(item) for item in self.repo.list_providers()]

    def setup_provider(self, provider_key: str, payload: ModelProviderSetup):
        self.ensure_builtin_providers()
        provider = self.repo.get_by_key(provider_key)
        if not provider:
            raise NotFoundError(f"Model provider not found: {provider_key}")

        update_payload = payload.model_dump(exclude_unset=True)
        if not update_payload:
            return self._provider_to_read_payload(provider)

        if "api_base" in update_payload and update_payload["api_base"] is not None:
            update_payload["api_base"] = str(update_payload["api_base"]).strip()
        if "api_key" in update_payload and update_payload["api_key"] is not None:
            normalized_api_key = str(update_payload["api_key"]).strip()
            if normalized_api_key:
                update_payload["api_key"] = normalized_api_key
            else:
                update_payload.pop("api_key", None)

        provider = self.repo.update_provider(provider, update_payload)
        return self._provider_to_read_payload(provider)

    def add_provider_model(self, provider_key: str, payload: ProviderModelCreate):
        self.ensure_builtin_providers()
        provider = self.repo.get_by_key(provider_key)
        if not provider:
            raise NotFoundError(f"Model provider not found: {provider_key}")

        existing = next(
            (
                item
                for item in provider.models
                if item.model_name == payload.model_name and item.model_type == payload.model_type
            ),
            None,
        )
        if existing:
            raise ConflictError(f"Model already exists: {payload.model_name}")

        return self.repo.create_model(
            {
                "provider_id": provider.id,
                "model_name": payload.model_name.strip(),
                "label": payload.label.strip(),
                "model_type": payload.model_type.strip(),
                "enabled": payload.enabled,
            }
        )

    def update_provider_model(self, model_id: int, payload: ProviderModelUpdate):
        model = self.repo.get_model_by_id(model_id)
        if not model:
            raise NotFoundError(f"Provider model not found: {model_id}")

        update_payload = payload.model_dump(exclude_unset=True)
        if not update_payload:
            return model

        for key in ("label", "model_type"):
            if key in update_payload and update_payload[key] is not None:
                update_payload[key] = str(update_payload[key]).strip()

        return self.repo.update_model(model, update_payload)

    def list_model_catalog(self, model_type: str | None = None) -> list[dict]:
        catalog = [
            {
                "id": "builtin:mock-gpt",
                "model_name": "mock-gpt",
                "label": "Mock GPT",
                "model_type": "llm",
                "provider_key": "builtin",
                "provider_name": "Built-in",
                "provider_type": "builtin",
            }
        ]
        items = self.repo.list_catalog(model_type=model_type)
        for item in items:
            provider = item.provider
            if not provider or not self._is_provider_configured(provider):
                continue
            catalog.append(
                {
                    "id": f"{provider.provider_key}:{item.id}",
                    "model_name": item.model_name,
                    "label": item.label,
                    "model_type": item.model_type,
                    "provider_key": provider.provider_key,
                    "provider_name": provider.display_name,
                    "provider_type": provider.provider_type,
                }
            )
        return catalog

    def resolve_runtime_model(self, model_name: str):
        if model_name == "mock-gpt":
            return None
        provider_model = self.repo.get_model_by_name(model_name, model_type="llm")
        if not provider_model or not provider_model.provider:
            return None
        if not self._is_provider_configured(provider_model.provider):
            return None
        return provider_model
