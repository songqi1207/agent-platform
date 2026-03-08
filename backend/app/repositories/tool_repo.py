from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.tool import AgentTool, Tool


class ToolRepository:
    def __init__(self, db: Session):
        self.db = db

    def create(self, payload: dict) -> Tool:
        tool = Tool(**payload)
        self.db.add(tool)
        self.db.commit()
        self.db.refresh(tool)
        return tool

    def list_tools(self) -> list[Tool]:
        stmt = select(Tool).order_by(Tool.created_at.desc())
        return list(self.db.scalars(stmt).all())

    def get_by_id(self, tool_id: int) -> Tool | None:
        stmt = select(Tool).where(Tool.id == tool_id)
        return self.db.scalar(stmt)

    def get_by_name(self, name: str) -> Tool | None:
        stmt = select(Tool).where(Tool.name == name)
        return self.db.scalar(stmt)

    def bind_to_agent(self, agent_id: str, tool_id: int) -> AgentTool:
        stmt = select(AgentTool).where(AgentTool.agent_id == agent_id, AgentTool.tool_id == tool_id)
        existing = self.db.scalar(stmt)
        if existing:
            return existing

        binding = AgentTool(agent_id=agent_id, tool_id=tool_id)
        self.db.add(binding)
        self.db.commit()
        self.db.refresh(binding)
        return binding

    def list_agent_tools(self, agent_id: str) -> list[Tool]:
        stmt = (
            select(Tool)
            .join(AgentTool, AgentTool.tool_id == Tool.id)
            .where(AgentTool.agent_id == agent_id, Tool.enabled.is_(True))
        )
        return list(self.db.scalars(stmt).all())