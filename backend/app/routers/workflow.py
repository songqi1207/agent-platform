from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.schemas.workflow import (
    PublishedWorkflowFormRead,
    WorkflowCreate,
    WorkflowGraphRequest,
    WorkflowGraphResponse,
    WorkflowNodeLastRunRead,
    WorkflowPublishResponse,
    WorkflowRead,
    WorkflowRunRead,
    WorkflowRunRequest,
    WorkflowUpdate,
)
from app.services.errors import ServiceError
from app.services.workflow_service import WorkflowService

router = APIRouter(prefix="/workflows", tags=["workflows"])


@router.post("", response_model=WorkflowRead)
def create_workflow(payload: WorkflowCreate, db: Session = Depends(get_db)):
    service = WorkflowService(db)
    try:
        return service.create_workflow(payload)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("", response_model=list[WorkflowRead])
def list_workflows(db: Session = Depends(get_db)):
    service = WorkflowService(db)
    try:
        return service.list_workflows()
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/{workflow_id}", response_model=WorkflowRead)
def get_workflow(workflow_id: str, db: Session = Depends(get_db)):
    service = WorkflowService(db)
    try:
        return service.get_workflow(workflow_id)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.put("/{workflow_id}", response_model=WorkflowRead)
def update_workflow(workflow_id: str, payload: WorkflowUpdate, db: Session = Depends(get_db)):
    service = WorkflowService(db)
    try:
        return service.update_workflow(workflow_id, payload)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.put("/{workflow_id}/graph", response_model=WorkflowGraphResponse)
def save_workflow_graph(workflow_id: str, payload: WorkflowGraphRequest, db: Session = Depends(get_db)):
    service = WorkflowService(db)
    try:
        workflow = service.save_graph(workflow_id, payload)
        return WorkflowGraphResponse(workflow_id=workflow.id, nodes=workflow.nodes, edges=workflow.edges)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/{workflow_id}/publish", response_model=WorkflowPublishResponse)
def publish_workflow(workflow_id: str, db: Session = Depends(get_db)):
    service = WorkflowService(db)
    try:
        workflow = service.publish_workflow(workflow_id)
        return WorkflowPublishResponse(
            workflow_id=workflow.id,
            version=workflow.version,
            status=workflow.status,
            published_at=workflow.updated_at,
        )
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/{workflow_id}/published-form", response_model=PublishedWorkflowFormRead)
def get_published_workflow_form(workflow_id: str, db: Session = Depends(get_db)):
    service = WorkflowService(db)
    try:
        return service.get_published_form(workflow_id)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/{workflow_id}/run", response_model=WorkflowRunRead)
def run_workflow(workflow_id: str, payload: WorkflowRunRequest, db: Session = Depends(get_db)):
    service = WorkflowService(db)
    try:
        return service.run_workflow(workflow_id, payload)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/{workflow_id}/nodes/{node_id}/run", response_model=WorkflowRunRead)
def run_workflow_node(workflow_id: str, node_id: str, payload: WorkflowRunRequest, db: Session = Depends(get_db)):
    service = WorkflowService(db)
    try:
        return service.run_workflow_node(workflow_id, node_id, payload)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/{workflow_id}/nodes/{node_id}/last-run", response_model=WorkflowNodeLastRunRead | None)
def get_workflow_node_last_run(workflow_id: str, node_id: str, db: Session = Depends(get_db)):
    service = WorkflowService(db)
    try:
        return service.get_last_node_run(workflow_id, node_id)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/runs/{run_id}", response_model=WorkflowRunRead)
def get_workflow_run(run_id: str, db: Session = Depends(get_db)):
    service = WorkflowService(db)
    try:
        return service.get_run(run_id)
    except ServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
