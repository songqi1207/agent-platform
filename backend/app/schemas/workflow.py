from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class WorkflowBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    description: str = ""


class WorkflowCreate(WorkflowBase):
    pass


class WorkflowUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=128)
    description: str | None = None


class WorkflowNodeInput(BaseModel):
    id: str
    node_type: str
    node_name: str
    position_x: int = 0
    position_y: int = 0
    config_json: dict = Field(default_factory=dict)


class WorkflowEdgeInput(BaseModel):
    id: str
    source_node_id: str
    target_node_id: str
    source_handle: str = ""
    target_handle: str = ""
    condition_json: dict = Field(default_factory=dict)


class WorkflowGraphRequest(BaseModel):
    nodes: list[WorkflowNodeInput] = Field(default_factory=list)
    edges: list[WorkflowEdgeInput] = Field(default_factory=list)


class WorkflowNodeRead(WorkflowNodeInput):
    model_config = ConfigDict(from_attributes=True)


class WorkflowEdgeRead(WorkflowEdgeInput):
    model_config = ConfigDict(from_attributes=True)


class WorkflowInputFieldRead(BaseModel):
    name: str
    label: str
    field_type: str
    required: bool = False
    default: str | int | float | bool | None = None
    placeholder: str = ""
    description: str = ""
    options: list[dict] = Field(default_factory=list)


class WorkflowVersionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    workflow_id: str
    version: int
    name: str
    description: str
    graph_json: dict
    input_schema_json: list[WorkflowInputFieldRead] = Field(default_factory=list)
    created_at: datetime


class WorkflowRead(WorkflowBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    status: str
    version: int
    created_at: datetime
    updated_at: datetime
    nodes: list[WorkflowNodeRead] = Field(default_factory=list)
    edges: list[WorkflowEdgeRead] = Field(default_factory=list)
    versions: list[WorkflowVersionRead] = Field(default_factory=list)


class WorkflowGraphResponse(BaseModel):
    workflow_id: str
    nodes: list[WorkflowNodeRead]
    edges: list[WorkflowEdgeRead]


class WorkflowPublishResponse(BaseModel):
    workflow_id: str
    version: int
    status: str
    published_at: datetime


class WorkflowRunRequest(BaseModel):
    input_json: dict = Field(default_factory=dict)


class WorkflowRunStepRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    node_id: str
    input_json: dict
    output_json: dict
    status: str
    latency_ms: int
    error_message: str


class WorkflowRunRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    workflow_id: str
    input_json: dict
    output_json: dict
    status: str
    error_message: str
    started_at: datetime
    finished_at: datetime | None
    steps: list[WorkflowRunStepRead] = Field(default_factory=list)


class WorkflowNodeLastRunRead(BaseModel):
    run_id: str
    workflow_id: str
    node_id: str
    status: str
    run_status: str
    input_json: dict
    output_json: dict
    latency_ms: int
    error_message: str
    started_at: datetime
    finished_at: datetime | None


class PublishedWorkflowFormRead(BaseModel):
    workflow_id: str
    version: int
    name: str
    description: str
    input_schema_json: list[WorkflowInputFieldRead] = Field(default_factory=list)
