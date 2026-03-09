from sqlalchemy.orm import Session

from app.repositories.agent_repo import AgentRepository
from app.repositories.tool_repo import ToolRepository
from app.schemas.tool import ToolCreate, ToolUpdate
from app.services.errors import ConflictError, NotFoundError
from app.tools.builtin import BUILTIN_TOOLS


class ToolService:
    def __init__(self, db: Session):
        self.repo = ToolRepository(db)
        self.agent_repo = AgentRepository(db)
        self.runtime_tools = {tool.name: tool for tool in BUILTIN_TOOLS}

    def ensure_builtin_tools(self) -> None:
        for tool in BUILTIN_TOOLS:
            existing = self.repo.get_by_name(tool.name)
            if existing:
                continue
            self.repo.create(
                {
                    "name": tool.name,
                    "description": tool.description,
                    "schema_json": tool.schema,
                    "tool_type": "builtin",
                    "enabled": True,
                }
            )

    def create_tool(self, payload: ToolCreate):
        existing = self.repo.get_by_name(payload.name)
        if existing:
            raise ConflictError(f"Tool already exists: {payload.name}")
        return self.repo.create(payload.model_dump(by_alias=True))

    def update_tool(self, tool_id: int, payload: ToolUpdate):
        tool = self.repo.get_by_id(tool_id)
        if not tool:
            raise NotFoundError(f"Tool not found: {tool_id}")
        update_payload = payload.model_dump(exclude_unset=True, by_alias=True)
        if not update_payload:
            return tool
        return self.repo.update(tool, update_payload)

    def list_tools(self):
        self.ensure_builtin_tools()
        return self.repo.list_tools()

    def bind_tool_to_agent(self, agent_id: str, tool_id: int):
        agent = self.agent_repo.get_by_id(agent_id)
        if not agent:
            raise NotFoundError(f"Agent not found: {agent_id}")
        tool = self.repo.get_by_id(tool_id)
        if not tool:
            raise NotFoundError(f"Tool not found: {tool_id}")
        return self.repo.bind_to_agent(agent_id, tool_id)

    def list_agent_tools(self, agent_id: str):
        agent = self.agent_repo.get_by_id(agent_id)
        if not agent:
            raise NotFoundError(f"Agent not found: {agent_id}")
        return self.repo.list_agent_tools(agent_id)

    def replace_agent_tools(self, agent_id: str, tool_ids: list[int]):
        agent = self.agent_repo.get_by_id(agent_id)
        if not agent:
            raise NotFoundError(f"Agent not found: {agent_id}")

        normalized_ids = sorted(set(tool_ids))
        for tool_id in normalized_ids:
            tool = self.repo.get_by_id(tool_id)
            if not tool:
                raise NotFoundError(f"Tool not found: {tool_id}")

        self.repo.replace_agent_tools(agent_id, normalized_ids)
        return self.repo.list_agent_tools(agent_id)

    def execute(self, tool_name: str, args: dict) -> dict:
        tool = self.runtime_tools.get(tool_name)
        if tool:
            return tool.run(args)
        return {"message": f"Tool '{tool_name}' has no runtime implementation in MVP."}
