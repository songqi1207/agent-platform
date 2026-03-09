from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ProviderModelCreate(BaseModel):
    model_name: str = Field(..., min_length=1, max_length=128)
    label: str = Field(..., min_length=1, max_length=128)
    model_type: str = Field(default="llm", min_length=1, max_length=32)
    enabled: bool = True


class ProviderModelUpdate(BaseModel):
    label: str | None = None
    model_type: str | None = None
    enabled: bool | None = None


class ModelProviderSetup(BaseModel):
    api_base: str | None = None
    api_key: str | None = None
    enabled: bool | None = None


class ProviderModelRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    model_name: str
    label: str
    model_type: str
    enabled: bool
    created_at: datetime
    updated_at: datetime


class ModelProviderRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    provider_key: str
    display_name: str
    provider_type: str
    description: str
    api_base: str
    enabled: bool
    capabilities_json: list[str]
    created_at: datetime
    updated_at: datetime
    is_configured: bool
    models: list[ProviderModelRead] = Field(default_factory=list)


class ModelCatalogItem(BaseModel):
    id: str
    model_name: str
    label: str
    model_type: str
    provider_key: str
    provider_name: str
    provider_type: str
