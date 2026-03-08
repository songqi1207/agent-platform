from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.schemas.log import RunLogRead
from app.services.run_log_service import RunLogService

router = APIRouter(prefix="/logs", tags=["logs"])


@router.get("", response_model=list[RunLogRead])
def list_logs(limit: int = Query(default=50, ge=1, le=200), db: Session = Depends(get_db)):
    service = RunLogService(db)
    return service.list_logs(limit=limit)


@router.get("/{request_id}", response_model=RunLogRead)
def get_log(request_id: str, db: Session = Depends(get_db)):
    service = RunLogService(db)
    log = service.get_by_request_id(request_id)
    if not log:
        raise HTTPException(status_code=404, detail=f"Run log not found: {request_id}")
    return log

