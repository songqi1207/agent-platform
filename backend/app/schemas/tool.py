from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ToolSchemaModel(BaseModel):
    model_config = ConfigDict(populate_by_name=True)


class ToolCreate(ToolSchemaModel):
    name: str = Field(..., min_length=1, max_length=64)
    description: str = ""
    schema_payload: dict = Field(default_factory=dict, alias="schema_json", serialization_alias="schema_json")
    tool_type: str = "custom"
    enabled: bool = True


class ToolUpdate(ToolSchemaModel):
    description: str | None = None
    schema_payload: dict | None = Field(default=None, alias="schema_json", serialization_alias="schema_json")
    tool_type: str | None = None
    enabled: bool | None = None


class ToolRead(ToolSchemaModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: int
    name: str
    description: str
    schema_payload: dict = Field(alias="schema_json", serialization_alias="schema_json")
    tool_type: str
    enabled: bool
    created_at: datetime


class ToolBindResponse(BaseModel):
    agent_id: str
    tool_id: int
    bound: bool


class ToolReplaceRequest(BaseModel):
    tool_ids: list[int] = Field(default_factory=list)


class ToolReplaceResponse(BaseModel):
    agent_id: str
    tool_ids: list[int]
