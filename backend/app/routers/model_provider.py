from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.schemas.model_provider import (
    ModelCatalogItem,
    ModelProviderRead,
    ModelProviderSetup,
    ProviderModelCreate,
    ProviderModelRead,
    ProviderModelUpdate,
)
from app.services.errors import ServiceError
from app.services.model_provider_service import ModelProviderService

router = APIRouter(tags=["model-providers"])


@router.get("/model-providers", response_model=list[ModelProviderRead])
def list_model_providers(db: Session = Depends(get_db)):
    service = ModelProviderService(db)
    return service.list_providers()


@router.put("/model-providers/{provider_key}", response_model=ModelProviderRead)
def setup_model_provider(provider_key: str, payload: ModelProviderSetup, db: Session = Depends(get_db)):
    service = ModelProviderService(db)
    try:
        return service.setup_provider(provider_key, payload)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/model-providers/{provider_key}/models", response_model=ProviderModelRead)
def add_provider_model(provider_key: str, payload: ProviderModelCreate, db: Session = Depends(get_db)):
    service = ModelProviderService(db)
    try:
        return service.add_provider_model(provider_key, payload)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.put("/provider-models/{model_id}", response_model=ProviderModelRead)
def update_provider_model(model_id: int, payload: ProviderModelUpdate, db: Session = Depends(get_db)):
    service = ModelProviderService(db)
    try:
        return service.update_provider_model(model_id, payload)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/models/catalog", response_model=list[ModelCatalogItem])
def list_model_catalog(model_type: str | None = Query(default="llm"), db: Session = Depends(get_db)):
    service = ModelProviderService(db)
    return service.list_model_catalog(model_type=model_type)
