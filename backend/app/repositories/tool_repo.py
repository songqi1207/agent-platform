from sqlalchemy import delete, select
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

    def update(self, tool: Tool, payload: dict) -> Tool:
        for key, value in payload.items():
            setattr(tool, key, value)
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

    def replace_agent_tools(self, agent_id: str, tool_ids: list[int]) -> list[AgentTool]:
        normalized_ids = sorted(set(tool_ids))
        delete_stmt = delete(AgentTool).where(AgentTool.agent_id == agent_id)
        if normalized_ids:
            delete_stmt = delete_stmt.where(AgentTool.tool_id.notin_(normalized_ids))
        self.db.execute(delete_stmt)

        if not normalized_ids:
            self.db.commit()
            return []

        stmt = select(AgentTool).where(AgentTool.agent_id == agent_id, AgentTool.tool_id.in_(normalized_ids))
        existing = self.db.scalars(stmt).all()
        existing_ids = {item.tool_id for item in existing}

        for tool_id in normalized_ids:
            if tool_id in existing_ids:
                continue
            self.db.add(AgentTool(agent_id=agent_id, tool_id=tool_id))

        self.db.commit()
        stmt = select(AgentTool).where(AgentTool.agent_id == agent_id, AgentTool.tool_id.in_(normalized_ids))
        return list(self.db.scalars(stmt).all())

    def list_agent_tools(self, agent_id: str) -> list[Tool]:
        stmt = (
            select(Tool)
            .join(AgentTool, AgentTool.tool_id == Tool.id)
            .where(AgentTool.agent_id == agent_id, Tool.enabled.is_(True))
        )
        return list(self.db.scalars(stmt).all())
