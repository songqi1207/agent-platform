from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ChatCompletionRequest(BaseModel):
    agent_id: str
    session_id: str | None = None
    user_id: str | None = None
    message: str = Field(..., min_length=1)


class ChatToolCallTrace(BaseModel):
    name: str
    arguments: dict
    result: dict


class ChatCompletionResponse(BaseModel):
    request_id: str
    agent_id: str
    session_id: str
    answer: str
    tool_calls: list[ChatToolCallTrace]
    rag_used: bool
    latency_ms: int


class ConversationMessageRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role: str
    content: str
    tool_call_json: dict | None
    created_at: datetime


class ConversationRead(BaseModel):
    session_id: str
    agent_id: str
    messages: list[ConversationMessageRead]

