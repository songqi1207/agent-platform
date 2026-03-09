from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.schemas.knowledge import (
    IndexDocumentResponse,
    KnowledgeBaseCreate,
    KnowledgeBaseRead,
    KnowledgeBindResponse,
    KnowledgeDocumentRead,
    KnowledgeReplaceRequest,
    KnowledgeReplaceResponse,
    RetrieveRequest,
    RetrieveResponse,
)
from app.services.errors import ServiceError
from app.services.knowledge_service import KnowledgeService

router = APIRouter(tags=["knowledge"])


@router.post("/knowledge/bases", response_model=KnowledgeBaseRead)
def create_knowledge_base(payload: KnowledgeBaseCreate, db: Session = Depends(get_db)):
    service = KnowledgeService(db)
    return service.create_base(name=payload.name, description=payload.description)


@router.get("/knowledge/bases", response_model=list[KnowledgeBaseRead])
def list_knowledge_bases(db: Session = Depends(get_db)):
    service = KnowledgeService(db)
    return service.list_bases()


@router.get("/agents/{agent_id}/knowledge", response_model=list[KnowledgeBaseRead])
def list_agent_knowledge_bases(agent_id: str, db: Session = Depends(get_db)):
    service = KnowledgeService(db)
    try:
        return service.list_agent_bases(agent_id)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/knowledge/documents", response_model=list[KnowledgeDocumentRead])
def list_documents(
    knowledge_base_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    service = KnowledgeService(db)
    return service.list_documents(knowledge_base_id=knowledge_base_id)


@router.post("/knowledge/documents/upload", response_model=KnowledgeDocumentRead)
async def upload_document(
    knowledge_base_id: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    service = KnowledgeService(db)
    try:
        content = await file.read()
        return service.upload_document(
            knowledge_base_id=knowledge_base_id,
            filename=file.filename or "uploaded.txt",
            file_bytes=content,
        )
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/knowledge/documents/{doc_id}/index", response_model=IndexDocumentResponse)
def index_document(doc_id: str, db: Session = Depends(get_db)):
    service = KnowledgeService(db)
    try:
        chunk_count = service.index_document(doc_id)
        return IndexDocumentResponse(document_id=doc_id, status="indexed", chunk_count=chunk_count)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/knowledge/retrieve", response_model=RetrieveResponse)
def retrieve(payload: RetrieveRequest, db: Session = Depends(get_db)):
    service = KnowledgeService(db)
    try:
        return service.retrieve(payload)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/agents/{agent_id}/knowledge/{knowledge_base_id}/bind", response_model=KnowledgeBindResponse)
def bind_agent_knowledge(agent_id: str, knowledge_base_id: str, db: Session = Depends(get_db)):
    service = KnowledgeService(db)
    try:
        service.bind_agent_kb(agent_id, knowledge_base_id)
        return KnowledgeBindResponse(agent_id=agent_id, knowledge_base_id=knowledge_base_id, bound=True)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.put("/agents/{agent_id}/knowledge", response_model=KnowledgeReplaceResponse)
def replace_agent_knowledge(agent_id: str, payload: KnowledgeReplaceRequest, db: Session = Depends(get_db)):
    service = KnowledgeService(db)
    try:
        bases = service.replace_agent_kbs(agent_id, payload.knowledge_base_ids)
        return KnowledgeReplaceResponse(agent_id=agent_id, knowledge_base_ids=[item.id for item in bases])
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
