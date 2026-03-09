from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.schemas.agent import AgentCreate, AgentPublishResponse, AgentRead, AgentUpdate
from app.services.agent_service import AgentService
from app.services.errors import ServiceError

router = APIRouter(prefix="/agents", tags=["agents"])


@router.post("", response_model=AgentRead)
def create_agent(payload: AgentCreate, db: Session = Depends(get_db)):
    service = AgentService(db)
    try:
        return service.create_agent(payload)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("", response_model=list[AgentRead])
def list_agents(db: Session = Depends(get_db)):
    service = AgentService(db)
    try:
        return service.list_agents()
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/{agent_id}", response_model=AgentRead)
def get_agent(agent_id: str, db: Session = Depends(get_db)):
    service = AgentService(db)
    try:
        return service.get_agent(agent_id)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.put("/{agent_id}", response_model=AgentRead)
def update_agent(agent_id: str, payload: AgentUpdate, db: Session = Depends(get_db)):
    service = AgentService(db)
    try:
        return service.update_agent(agent_id, payload)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/{agent_id}/publish", response_model=AgentPublishResponse)
def publish_agent(agent_id: str, db: Session = Depends(get_db)):
    service = AgentService(db)
    try:
        version = service.publish_agent(agent_id)
        return AgentPublishResponse(
            agent_id=agent_id,
            version=version.version,
            status="published",
            published_at=version.created_at,
        )
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
