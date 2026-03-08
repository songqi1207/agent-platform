from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ToolCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=64)
    description: str = ""
    schema_json: dict = Field(default_factory=dict)
    tool_type: str = "custom"
    enabled: bool = True


class ToolRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str
    schema_json: dict
    tool_type: str
    enabled: bool
    created_at: datetime


class ToolBindResponse(BaseModel):
    agent_id: str
    tool_id: int
    bound: bool

