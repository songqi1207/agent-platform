from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.eval import EvalCase, EvalDataset, EvalResult, EvalRun


class EvalRepository:
    def __init__(self, db: Session):
        self.db = db

    def create_dataset(self, payload: dict) -> EvalDataset:
        dataset = EvalDataset(**payload)
        self.db.add(dataset)
        self.db.commit()
        self.db.refresh(dataset)
        return dataset

    def list_datasets(self) -> list[EvalDataset]:
        stmt = select(EvalDataset).order_by(EvalDataset.created_at.desc())
        return list(self.db.scalars(stmt).all())

    def get_dataset(self, dataset_id: str) -> EvalDataset | None:
        stmt = select(EvalDataset).where(EvalDataset.id == dataset_id)
        return self.db.scalar(stmt)

    def get_dataset_by_name(self, name: str) -> EvalDataset | None:
        stmt = select(EvalDataset).where(EvalDataset.name == name)
        return self.db.scalar(stmt)

    def create_case(self, payload: dict) -> EvalCase:
        case = EvalCase(**payload)
        self.db.add(case)
        self.db.commit()
        self.db.refresh(case)
        return case

    def list_cases(self, dataset_id: str) -> list[EvalCase]:
        stmt = select(EvalCase).where(EvalCase.dataset_id == dataset_id).order_by(EvalCase.id.asc())
        return list(self.db.scalars(stmt).all())

    def create_run(self, payload: dict) -> EvalRun:
        run = EvalRun(**payload)
        self.db.add(run)
        self.db.commit()
        self.db.refresh(run)
        return run

    def update_run(
        self,
        run: EvalRun,
        *,
        average_score: float,
        status: str,
        finished_at: datetime | None,
    ) -> EvalRun:
        run.average_score = average_score
        run.status = status
        run.finished_at = finished_at
        self.db.add(run)
        self.db.commit()
        self.db.refresh(run)
        return run

    def get_run(self, run_id: str) -> EvalRun | None:
        stmt = select(EvalRun).where(EvalRun.id == run_id)
        return self.db.scalar(stmt)

    def create_result(self, payload: dict) -> EvalResult:
        result = EvalResult(**payload)
        self.db.add(result)
        self.db.commit()
        self.db.refresh(result)
        return result

    def list_results(self, run_id: str) -> list[EvalResult]:
        stmt = select(EvalResult).where(EvalResult.run_id == run_id).order_by(EvalResult.id.asc())
        return list(self.db.scalars(stmt).all())
