from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.run_log import RunLog


class RunLogRepository:
    def __init__(self, db: Session):
        self.db = db

    def create(self, payload: dict) -> RunLog:
        log = RunLog(**payload)
        self.db.add(log)
        self.db.commit()
        self.db.refresh(log)
        return log

    def list(self, limit: int = 50) -> list[RunLog]:
        stmt = select(RunLog).order_by(desc(RunLog.created_at)).limit(limit)
        return list(self.db.scalars(stmt).all())

    def get_by_request_id(self, request_id: str) -> RunLog | None:
        stmt = select(RunLog).where(RunLog.request_id == request_id)
        return self.db.scalar(stmt)

