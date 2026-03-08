from sqlalchemy.orm import Session

from app.repositories.run_log_repo import RunLogRepository


class RunLogService:
    def __init__(self, db: Session):
        self.repo = RunLogRepository(db)

    def create(
        self,
        *,
        request_id: str,
        agent_id: str,
        session_id: str,
        input_text: str,
        output_text: str,
        rag_context_json: list,
        tool_trace_json: list,
        latency_ms: int,
        status: str,
        error_message: str | None = None,
    ):
        payload = {
            "request_id": request_id,
            "agent_id": agent_id,
            "session_id": session_id,
            "input_text": input_text,
            "output_text": output_text,
            "rag_context_json": rag_context_json,
            "tool_trace_json": tool_trace_json,
            "latency_ms": latency_ms,
            "status": status,
            "error_message": error_message,
        }
        return self.repo.create(payload)

    def list_logs(self, limit: int = 50):
        return self.repo.list(limit=limit)

    def get_by_request_id(self, request_id: str):
        return self.repo.get_by_request_id(request_id)

