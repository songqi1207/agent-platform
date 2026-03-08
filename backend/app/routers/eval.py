from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.schemas.eval import EvalDatasetCreate, EvalDatasetRead, EvalResultsResponse, EvalRunRequest, EvalRunResponse
from app.services.errors import ServiceError
from app.services.eval_service import EvalService

router = APIRouter(tags=["eval"])


@router.post("/eval/datasets", response_model=EvalDatasetRead)
def create_eval_dataset(payload: EvalDatasetCreate, db: Session = Depends(get_db)):
    service = EvalService(db)
    try:
        return service.create_dataset(payload)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/eval/datasets", response_model=list[EvalDatasetRead])
def list_eval_datasets(db: Session = Depends(get_db)):
    service = EvalService(db)
    return service.list_datasets()


@router.post("/eval/run", response_model=EvalRunResponse)
def run_eval(payload: EvalRunRequest, db: Session = Depends(get_db)):
    service = EvalService(db)
    try:
        return service.run(payload)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/eval/results/{task_id}", response_model=EvalResultsResponse)
def get_eval_results(task_id: str, db: Session = Depends(get_db)):
    service = EvalService(db)
    try:
        return service.get_results(task_id)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

