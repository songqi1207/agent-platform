import os
import uuid
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.config import settings
from app.repositories.agent_repo import AgentRepository
from app.repositories.knowledge_repo import KnowledgeRepository
from app.schemas.knowledge import RetrieveItem, RetrieveRequest, RetrieveResponse
from app.services.errors import BadRequestError, ConflictError, NotFoundError
from app.services.rag_utils import cosine_similarity, split_text_to_chunks, text_to_vector


class KnowledgeService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = KnowledgeRepository(db)
        self.agent_repo = AgentRepository(db)
        self.upload_root = Path(settings.data_dir) / "uploads"
        self.upload_root.mkdir(parents=True, exist_ok=True)

    def create_base(self, *, name: str, description: str):
        existing = self.repo.get_base_by_name(name)
        if existing:
            raise ConflictError(f"Knowledge base already exists: {name}")
        return self.repo.create_base({"name": name, "description": description})

    def list_bases(self):
        return self.repo.list_bases()

    def list_agent_bases(self, agent_id: str):
        agent = self.agent_repo.get_by_id(agent_id)
        if not agent:
            raise NotFoundError(f"Agent not found: {agent_id}")
        return self.repo.list_agent_kbs(agent_id)

    def bind_agent_kb(self, agent_id: str, kb_id: str):
        agent = self.agent_repo.get_by_id(agent_id)
        if not agent:
            raise NotFoundError(f"Agent not found: {agent_id}")
        kb = self.repo.get_base(kb_id)
        if not kb:
            raise NotFoundError(f"Knowledge base not found: {kb_id}")
        return self.repo.bind_agent_kb(agent_id, kb_id)

    def replace_agent_kbs(self, agent_id: str, kb_ids: list[str]):
        agent = self.agent_repo.get_by_id(agent_id)
        if not agent:
            raise NotFoundError(f"Agent not found: {agent_id}")

        normalized_ids = sorted(set(kb_ids))
        for kb_id in normalized_ids:
            kb = self.repo.get_base(kb_id)
            if not kb:
                raise NotFoundError(f"Knowledge base not found: {kb_id}")

        self.repo.replace_agent_kbs(agent_id, normalized_ids)
        return self.repo.list_agent_kbs(agent_id)

    def upload_document(self, *, knowledge_base_id: str, filename: str, file_bytes: bytes):
        kb = self.repo.get_base(knowledge_base_id)
        if not kb:
            raise NotFoundError(f"Knowledge base not found: {knowledge_base_id}")

        suffix = Path(filename).suffix.lower()
        if suffix not in {".txt", ".md", ".pdf"}:
            raise BadRequestError("Only txt/md/pdf are supported in MVP.")

        doc_id = str(uuid.uuid4())
        safe_name = f"{doc_id}_{Path(filename).name}"
        target_dir = self.upload_root / knowledge_base_id
        target_dir.mkdir(parents=True, exist_ok=True)
        target_path = target_dir / safe_name
        target_path.write_bytes(file_bytes)

        return self.repo.create_document(
            {
                "id": doc_id,
                "knowledge_base_id": knowledge_base_id,
                "name": Path(filename).name,
                "source_type": "upload",
                "source_path": str(target_path),
                "status": "uploaded",
            }
        )

    def list_documents(self, knowledge_base_id: str | None = None):
        return self.repo.list_documents(knowledge_base_id=knowledge_base_id)

    def index_document(self, doc_id: str) -> int:
        doc = self.repo.get_document(doc_id)
        if not doc:
            raise NotFoundError(f"Document not found: {doc_id}")
        if not os.path.exists(doc.source_path):
            raise NotFoundError(f"Document file not found: {doc.source_path}")

        self.repo.update_document(doc, {"status": "indexing"})
        text = self._extract_text(doc.source_path)
        chunks = split_text_to_chunks(text, settings.rag_chunk_size, settings.rag_chunk_overlap)
        if not chunks:
            self.repo.update_document(doc, {"status": "failed"})
            raise BadRequestError("Document contains no indexable text.")

        records = []
        for idx, chunk in enumerate(chunks):
            records.append(
                {
                    "chunk_text": chunk,
                    "metadata_json": {
                        "chunk_index": idx,
                        "embedding": text_to_vector(chunk),
                    },
                }
            )

        self.repo.replace_chunks(doc_id, records)
        self.repo.update_document(doc, {"status": "indexed"})
        return len(records)

    def retrieve(self, payload: RetrieveRequest) -> RetrieveResponse:
        query = payload.query.strip()
        if not query:
            raise BadRequestError("query is required")

        kb_ids = payload.knowledge_base_ids.copy()
        if not kb_ids and payload.agent_id:
            kb_ids = self.repo.list_agent_kb_ids(payload.agent_id)
        if not kb_ids:
            return RetrieveResponse(query=query, items=[])

        query_vec = text_to_vector(query)
        chunks = self.repo.retrieve_chunks_by_kb_ids(kb_ids, limit=500)
        scored: list[RetrieveItem] = []
        for chunk in chunks:
            emb = chunk.metadata_json.get("embedding", [])
            if not emb:
                continue
            score = cosine_similarity(query_vec, emb)
            if score <= 0:
                continue
            scored.append(
                RetrieveItem(
                    chunk_id=chunk.id,
                    document_id=chunk.document_id,
                    score=round(float(score), 6),
                    text=chunk.chunk_text,
                )
            )

        scored.sort(key=lambda x: x.score, reverse=True)
        return RetrieveResponse(query=query, items=scored[: payload.top_k])

    def _extract_text(self, source_path: str) -> str:
        suffix = Path(source_path).suffix.lower()
        if suffix in {".txt", ".md"}:
            return self._read_text_file(source_path)
        if suffix == ".pdf":
            return self._read_pdf_file(source_path)
        raise BadRequestError(f"Unsupported document type: {suffix}")

    @staticmethod
    def _read_text_file(path: str) -> str:
        for encoding in ("utf-8", "utf-8-sig", "gbk", "latin-1"):
            try:
                return Path(path).read_text(encoding=encoding)
            except UnicodeDecodeError:
                continue
        raise BadRequestError("Unable to decode text document.")

    @staticmethod
    def _read_pdf_file(path: str) -> str:
        try:
            from pypdf import PdfReader
        except ImportError as exc:
            raise BadRequestError("pypdf is required for PDF parsing.") from exc

        reader = PdfReader(path)
        parts = []
        for page in reader.pages:
            parts.append(page.extract_text() or "")
        return "\n".join(parts)
