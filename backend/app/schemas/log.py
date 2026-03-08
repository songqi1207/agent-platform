from datetime import datetime

from pydantic import BaseModel, ConfigDict


class RunLogRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    request_id: str
    agent_id: str
    session_id: str
    input_text: str
    output_text: str
    rag_context_json: list
    tool_trace_json: list
    latency_ms: int
    status: str
    error_message: str | None
    created_at: datetime

