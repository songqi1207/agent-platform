from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.schemas.chat import ChatCompletionRequest, ChatCompletionResponse, ConversationRead
from app.services.chat_service import ChatService
from app.services.errors import ServiceError

router = APIRouter(tags=["chat"])


@router.post("/chat/completions", response_model=ChatCompletionResponse)
def chat_completion(payload: ChatCompletionRequest, db: Session = Depends(get_db)):
    service = ChatService(db)
    try:
        return service.complete(payload)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.get("/conversations/{session_id}", response_model=ConversationRead)
def get_conversation(
    session_id: str,
    agent_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    service = ChatService(db)
    conversation = service.get_conversation(session_id=session_id, agent_id=agent_id)
    if not conversation:
        raise HTTPException(status_code=404, detail=f"Conversation not found: {session_id}")
    return conversation

