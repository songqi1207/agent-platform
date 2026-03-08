from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class EvalCaseCreate(BaseModel):
    question: str = Field(..., min_length=1)
    expected_answer: str = ""
    reference_keywords: list[str] = Field(default_factory=list)


class EvalDatasetCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    description: str = ""
    cases: list[EvalCaseCreate] = Field(default_factory=list)


class EvalDatasetRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    description: str
    created_at: datetime


class EvalRunRequest(BaseModel):
    dataset_id: str
    agent_id: str


class EvalRunResponse(BaseModel):
    task_id: str
    dataset_id: str
    agent_id: str
    status: str
    average_score: float


class EvalResultItem(BaseModel):
    case_id: int
    question: str
    answer: str
    score: float
    reason: str


class EvalResultsResponse(BaseModel):
    task_id: str
    dataset_id: str
    agent_id: str
    status: str
    average_score: float
    created_at: datetime
    finished_at: datetime | None
    items: list[EvalResultItem]

