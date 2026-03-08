from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.schemas.tool import ToolBindResponse, ToolCreate, ToolRead
from app.services.errors import ServiceError
from app.services.tool_service import ToolService

router = APIRouter(tags=["tools"])


@router.post("/tools", response_model=ToolRead)
def create_tool(payload: ToolCreate, db: Session = Depends(get_db)):
    service = ToolService(db)
    try:
        return service.create_tool(payload)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/tools", response_model=list[ToolRead])
def list_tools(db: Session = Depends(get_db)):
    service = ToolService(db)
    return service.list_tools()


@router.get("/agents/{agent_id}/tools", response_model=list[ToolRead])
def list_agent_tools(agent_id: str, db: Session = Depends(get_db)):
    service = ToolService(db)
    try:
        return service.list_agent_tools(agent_id)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/agents/{agent_id}/tools/{tool_id}/bind", response_model=ToolBindResponse)
def bind_tool(agent_id: str, tool_id: int, db: Session = Depends(get_db)):
    service = ToolService(db)
    try:
        service.bind_tool_to_agent(agent_id, tool_id)
        return ToolBindResponse(agent_id=agent_id, tool_id=tool_id, bound=True)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
