from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class KnowledgeBaseCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    description: str = ""


class KnowledgeBaseRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    description: str
    created_at: datetime


class KnowledgeDocumentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    knowledge_base_id: str
    name: str
    source_type: str
    source_path: str
    status: str
    created_at: datetime
    updated_at: datetime


class KnowledgeBindResponse(BaseModel):
    agent_id: str
    knowledge_base_id: str
    bound: bool


class KnowledgeReplaceRequest(BaseModel):
    knowledge_base_ids: list[str] = Field(default_factory=list)


class KnowledgeReplaceResponse(BaseModel):
    agent_id: str
    knowledge_base_ids: list[str]


class IndexDocumentResponse(BaseModel):
    document_id: str
    status: str
    chunk_count: int


class RetrieveRequest(BaseModel):
    query: str
    agent_id: str | None = None
    knowledge_base_ids: list[str] = Field(default_factory=list)
    top_k: int = Field(default=3, ge=1, le=20)


class RetrieveItem(BaseModel):
    chunk_id: int
    document_id: str
    score: float
    text: str


class RetrieveResponse(BaseModel):
    query: str
    items: list[RetrieveItem]
