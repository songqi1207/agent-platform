from __future__ import annotations

from datetime import datetime
from typing import Dict, List

from sqlalchemy import delete, desc, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.models.workflow import Workflow, WorkflowEdge, WorkflowNode, WorkflowRun, WorkflowRunStep, WorkflowVersion
from app.services.errors import DatabaseError


class WorkflowRepository:
    def __init__(self, db: Session):
        self.db = db

    def _raise_db_error(self, action: str, exc: Exception) -> None:
        self.db.rollback()
        detail = str(getattr(exc, "orig", exc))
        raise DatabaseError(f"{action} failed: {detail}") from exc

    def create(self, payload: dict) -> Workflow:
        try:
            workflow = Workflow(**payload)
            self.db.add(workflow)
            self.db.commit()
            self.db.refresh(workflow)
            return workflow
        except SQLAlchemyError as exc:
            self._raise_db_error("create workflow", exc)

    def list_workflows(self) -> List[Workflow]:
        try:
            stmt = (
                select(Workflow)
                .options(selectinload(Workflow.nodes), selectinload(Workflow.edges), selectinload(Workflow.versions))
                .execution_options(populate_existing=True)
                .order_by(desc(Workflow.updated_at))
            )
            return list(self.db.scalars(stmt).all())
        except SQLAlchemyError as exc:
            self._raise_db_error("list workflows", exc)

    def get_by_id(self, workflow_id: str) -> Workflow | None:
        try:
            stmt = (
                select(Workflow)
                .options(selectinload(Workflow.nodes), selectinload(Workflow.edges), selectinload(Workflow.versions))
                .execution_options(populate_existing=True)
                .where(Workflow.id == workflow_id)
            )
            return self.db.scalar(stmt)
        except SQLAlchemyError as exc:
            self._raise_db_error("load workflow", exc)

    def update(self, workflow: Workflow, updates: dict) -> Workflow:
        try:
            for key, value in updates.items():
                setattr(workflow, key, value)
            self.db.add(workflow)
            self.db.commit()
            self.db.refresh(workflow)
            return workflow
        except SQLAlchemyError as exc:
            self._raise_db_error("update workflow", exc)

    def replace_graph(
        self,
        workflow_id: str,
        nodes: List[Dict],
        edges: List[Dict],
    ) -> Workflow:
        try:
            self.db.execute(delete(WorkflowNode).where(WorkflowNode.workflow_id == workflow_id))
            self.db.execute(delete(WorkflowEdge).where(WorkflowEdge.workflow_id == workflow_id))

            for node in nodes:
                self.db.add(WorkflowNode(workflow_id=workflow_id, **node))

            for edge in edges:
                self.db.add(WorkflowEdge(workflow_id=workflow_id, **edge))

            workflow = self.get_by_id(workflow_id)
            if workflow:
                workflow.updated_at = datetime.utcnow()
                self.db.add(workflow)

            self.db.commit()
            self.db.expire_all()
            refreshed = self.get_by_id(workflow_id)
            assert refreshed is not None
            return refreshed
        except SQLAlchemyError as exc:
            self._raise_db_error("save workflow graph", exc)

    def create_run(self, payload: dict) -> WorkflowRun:
        try:
            run = WorkflowRun(**payload)
            self.db.add(run)
            self.db.commit()
            self.db.refresh(run)
            return run
        except SQLAlchemyError as exc:
            self._raise_db_error("create workflow run", exc)

    def add_run_step(self, payload: dict) -> WorkflowRunStep:
        try:
            step = WorkflowRunStep(**payload)
            self.db.add(step)
            self.db.commit()
            self.db.refresh(step)
            return step
        except SQLAlchemyError as exc:
            self._raise_db_error("create workflow run step", exc)

    def complete_run(
        self,
        run: WorkflowRun,
        *,
        output_json: dict,
        status: str,
        error_message: str = "",
    ) -> WorkflowRun:
        try:
            run.output_json = output_json
            run.status = status
            run.error_message = error_message
            run.finished_at = datetime.utcnow()
            self.db.add(run)
            self.db.commit()
            self.db.refresh(run)
            return run
        except SQLAlchemyError as exc:
            self._raise_db_error("complete workflow run", exc)

    def get_latest_version(self, workflow_id: str) -> WorkflowVersion | None:
        try:
            stmt = (
                select(WorkflowVersion)
                .where(WorkflowVersion.workflow_id == workflow_id)
                .order_by(desc(WorkflowVersion.version))
                .limit(1)
            )
            return self.db.scalar(stmt)
        except SQLAlchemyError as exc:
            self._raise_db_error("load workflow version", exc)

    def publish_version(self, workflow: Workflow, *, input_schema_json: list[dict]) -> WorkflowVersion:
        try:
            latest = self.get_latest_version(workflow.id)
            new_version = 1 if latest is None else latest.version + 1
            snapshot = WorkflowVersion(
                workflow_id=workflow.id,
                version=new_version,
                name=workflow.name,
                description=workflow.description,
                graph_json={
                    "nodes": [
                        {
                            "id": node.id,
                            "node_type": node.node_type,
                            "node_name": node.node_name,
                            "position_x": node.position_x,
                            "position_y": node.position_y,
                            "config_json": node.config_json,
                        }
                        for node in workflow.nodes
                    ],
                    "edges": [
                        {
                            "id": edge.id,
                            "source_node_id": edge.source_node_id,
                            "target_node_id": edge.target_node_id,
                            "source_handle": edge.source_handle,
                            "target_handle": edge.target_handle,
                            "condition_json": edge.condition_json,
                        }
                        for edge in workflow.edges
                    ],
                },
                input_schema_json=input_schema_json,
            )
            workflow.status = "published"
            workflow.version = new_version
            self.db.add(snapshot)
            self.db.add(workflow)
            self.db.commit()
            self.db.refresh(snapshot)
            self.db.refresh(workflow)
            return snapshot
        except SQLAlchemyError as exc:
            self._raise_db_error("publish workflow", exc)

    def get_run(self, run_id: str) -> WorkflowRun | None:
        try:
            stmt = (
                select(WorkflowRun)
                .options(selectinload(WorkflowRun.steps))
                .execution_options(populate_existing=True)
                .where(WorkflowRun.id == run_id)
            )
            return self.db.scalar(stmt)
        except SQLAlchemyError as exc:
            self._raise_db_error("load workflow run", exc)

    def get_latest_node_run_step(self, workflow_id: str, node_id: str) -> tuple[WorkflowRun, WorkflowRunStep] | None:
        try:
            stmt = (
                select(WorkflowRun, WorkflowRunStep)
                .join(WorkflowRunStep, WorkflowRunStep.run_id == WorkflowRun.id)
                .where(WorkflowRun.workflow_id == workflow_id, WorkflowRunStep.node_id == node_id)
                .order_by(desc(WorkflowRun.started_at), desc(WorkflowRunStep.id))
            )
            row = self.db.execute(stmt).first()
            if not row:
                return None
            return row[0], row[1]
        except SQLAlchemyError as exc:
            self._raise_db_error("load workflow node last run", exc)
