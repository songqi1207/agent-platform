from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class AgentBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    description: str = ""
    system_prompt: str = ""
    model_name: str = "mock-gpt"
    temperature: float = Field(default=0.2, ge=0.0, le=2.0)
    use_rag: bool = False
    allow_tools: bool = False


class AgentCreate(AgentBase):
    pass


class AgentUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=128)
    description: str | None = None
    system_prompt: str | None = None
    model_name: str | None = None
    temperature: float | None = Field(default=None, ge=0.0, le=2.0)
    use_rag: bool | None = None
    allow_tools: bool | None = None


class AgentRead(AgentBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    status: str
    created_at: datetime
    updated_at: datetime


class AgentPublishResponse(BaseModel):
    agent_id: str
    version: int
    status: str
    published_at: datetime

