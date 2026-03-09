from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.knowledge import AgentKnowledgeBase, KnowledgeBase, KnowledgeChunk, KnowledgeDocument


class KnowledgeRepository:
    def __init__(self, db: Session):
        self.db = db

    def create_base(self, payload: dict) -> KnowledgeBase:
        kb = KnowledgeBase(**payload)
        self.db.add(kb)
        self.db.commit()
        self.db.refresh(kb)
        return kb

    def list_bases(self) -> list[KnowledgeBase]:
        stmt = select(KnowledgeBase).order_by(KnowledgeBase.created_at.desc())
        return list(self.db.scalars(stmt).all())

    def get_base(self, kb_id: str) -> KnowledgeBase | None:
        stmt = select(KnowledgeBase).where(KnowledgeBase.id == kb_id)
        return self.db.scalar(stmt)

    def get_base_by_name(self, name: str) -> KnowledgeBase | None:
        stmt = select(KnowledgeBase).where(KnowledgeBase.name == name)
        return self.db.scalar(stmt)

    def bind_agent_kb(self, agent_id: str, kb_id: str) -> AgentKnowledgeBase:
        stmt = select(AgentKnowledgeBase).where(
            AgentKnowledgeBase.agent_id == agent_id,
            AgentKnowledgeBase.knowledge_base_id == kb_id,
        )
        existing = self.db.scalar(stmt)
        if existing:
            return existing
        binding = AgentKnowledgeBase(agent_id=agent_id, knowledge_base_id=kb_id)
        self.db.add(binding)
        self.db.commit()
        self.db.refresh(binding)
        return binding

    def replace_agent_kbs(self, agent_id: str, kb_ids: list[str]) -> list[AgentKnowledgeBase]:
        normalized_ids = sorted(set(kb_ids))
        delete_stmt = delete(AgentKnowledgeBase).where(AgentKnowledgeBase.agent_id == agent_id)
        if normalized_ids:
            delete_stmt = delete_stmt.where(AgentKnowledgeBase.knowledge_base_id.notin_(normalized_ids))
        self.db.execute(delete_stmt)

        if not normalized_ids:
            self.db.commit()
            return []

        stmt = select(AgentKnowledgeBase).where(
            AgentKnowledgeBase.agent_id == agent_id,
            AgentKnowledgeBase.knowledge_base_id.in_(normalized_ids),
        )
        existing = self.db.scalars(stmt).all()
        existing_ids = {item.knowledge_base_id for item in existing}

        for kb_id in normalized_ids:
            if kb_id in existing_ids:
                continue
            self.db.add(AgentKnowledgeBase(agent_id=agent_id, knowledge_base_id=kb_id))

        self.db.commit()
        stmt = select(AgentKnowledgeBase).where(
            AgentKnowledgeBase.agent_id == agent_id,
            AgentKnowledgeBase.knowledge_base_id.in_(normalized_ids),
        )
        return list(self.db.scalars(stmt).all())

    def list_agent_kb_ids(self, agent_id: str) -> list[str]:
        stmt = select(AgentKnowledgeBase.knowledge_base_id).where(AgentKnowledgeBase.agent_id == agent_id)
        return list(self.db.scalars(stmt).all())

    def list_agent_kbs(self, agent_id: str) -> list[KnowledgeBase]:
        stmt = (
            select(KnowledgeBase)
            .join(AgentKnowledgeBase, AgentKnowledgeBase.knowledge_base_id == KnowledgeBase.id)
            .where(AgentKnowledgeBase.agent_id == agent_id)
            .order_by(KnowledgeBase.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def create_document(self, payload: dict) -> KnowledgeDocument:
        doc = KnowledgeDocument(**payload)
        self.db.add(doc)
        self.db.commit()
        self.db.refresh(doc)
        return doc

    def get_document(self, doc_id: str) -> KnowledgeDocument | None:
        stmt = select(KnowledgeDocument).where(KnowledgeDocument.id == doc_id)
        return self.db.scalar(stmt)

    def list_documents(self, knowledge_base_id: str | None = None) -> list[KnowledgeDocument]:
        stmt = select(KnowledgeDocument).order_by(KnowledgeDocument.created_at.desc())
        if knowledge_base_id:
            stmt = stmt.where(KnowledgeDocument.knowledge_base_id == knowledge_base_id)
        return list(self.db.scalars(stmt).all())

    def update_document(self, doc: KnowledgeDocument, updates: dict) -> KnowledgeDocument:
        for key, value in updates.items():
            setattr(doc, key, value)
        self.db.add(doc)
        self.db.commit()
        self.db.refresh(doc)
        return doc

    def replace_chunks(self, doc_id: str, chunks: list[dict]) -> None:
        self.db.execute(delete(KnowledgeChunk).where(KnowledgeChunk.document_id == doc_id))
        for chunk in chunks:
            self.db.add(KnowledgeChunk(document_id=doc_id, **chunk))
        self.db.commit()

    def retrieve_chunks_by_kb_ids(self, kb_ids: list[str], limit: int = 200) -> list[KnowledgeChunk]:
        if not kb_ids:
            return []
        stmt = (
            select(KnowledgeChunk)
            .join(KnowledgeDocument, KnowledgeDocument.id == KnowledgeChunk.document_id)
            .where(KnowledgeDocument.knowledge_base_id.in_(kb_ids), KnowledgeDocument.status == "indexed")
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())
