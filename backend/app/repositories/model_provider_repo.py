from sqlalchemy import Select, select
from sqlalchemy.orm import Session, selectinload

from app.models.model_provider import ModelProvider, ProviderModel


class ModelProviderRepository:
    def __init__(self, db: Session):
        self.db = db

    @staticmethod
    def _base_provider_stmt() -> Select[tuple[ModelProvider]]:
        return select(ModelProvider).options(selectinload(ModelProvider.models)).order_by(ModelProvider.display_name.asc())

    def list_providers(self) -> list[ModelProvider]:
        stmt = self._base_provider_stmt()
        return list(self.db.scalars(stmt).all())

    def get_by_key(self, provider_key: str) -> ModelProvider | None:
        stmt = self._base_provider_stmt().where(ModelProvider.provider_key == provider_key)
        return self.db.scalar(stmt)

    def get_by_id(self, provider_id: int) -> ModelProvider | None:
        stmt = self._base_provider_stmt().where(ModelProvider.id == provider_id)
        return self.db.scalar(stmt)

    def create_provider(self, payload: dict) -> ModelProvider:
        provider = ModelProvider(**payload)
        self.db.add(provider)
        self.db.commit()
        self.db.refresh(provider)
        return self.get_by_id(provider.id) or provider

    def update_provider(self, provider: ModelProvider, payload: dict) -> ModelProvider:
        for key, value in payload.items():
            setattr(provider, key, value)
        self.db.add(provider)
        self.db.commit()
        self.db.refresh(provider)
        return self.get_by_id(provider.id) or provider

    def create_model(self, payload: dict) -> ProviderModel:
        model = ProviderModel(**payload)
        self.db.add(model)
        self.db.commit()
        self.db.refresh(model)
        return model

    def get_model_by_id(self, model_id: int) -> ProviderModel | None:
        stmt = select(ProviderModel).where(ProviderModel.id == model_id)
        return self.db.scalar(stmt)

    def get_model_by_name(self, model_name: str, model_type: str | None = None) -> ProviderModel | None:
        stmt = (
            select(ProviderModel)
            .join(ModelProvider, ProviderModel.provider_id == ModelProvider.id)
            .options(selectinload(ProviderModel.provider))
            .where(
                ProviderModel.model_name == model_name,
                ProviderModel.enabled.is_(True),
                ModelProvider.enabled.is_(True),
            )
        )
        if model_type:
            stmt = stmt.where(ProviderModel.model_type == model_type)
        return self.db.scalar(stmt)

    def update_model(self, model: ProviderModel, payload: dict) -> ProviderModel:
        for key, value in payload.items():
            setattr(model, key, value)
        self.db.add(model)
        self.db.commit()
        self.db.refresh(model)
        return model

    def list_catalog(self, model_type: str | None = None) -> list[ProviderModel]:
        stmt = (
            select(ProviderModel)
            .join(ModelProvider, ProviderModel.provider_id == ModelProvider.id)
            .options(selectinload(ProviderModel.provider))
            .where(
                ProviderModel.enabled.is_(True),
                ModelProvider.enabled.is_(True),
            )
            .order_by(ModelProvider.display_name.asc(), ProviderModel.label.asc())
        )
        if model_type:
            stmt = stmt.where(ProviderModel.model_type == model_type)
        return list(self.db.scalars(stmt).all())
