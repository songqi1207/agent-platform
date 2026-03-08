from sqlalchemy.orm import Session

from app.repositories.agent_repo import AgentRepository
from app.schemas.agent import AgentCreate, AgentUpdate
from app.services.errors import NotFoundError


class AgentService:
    def __init__(self, db: Session):
        self.repo = AgentRepository(db)

    def create_agent(self, payload: AgentCreate):
        return self.repo.create(payload.model_dump())

    def list_agents(self):
        return self.repo.list()

    def get_agent(self, agent_id: str):
        agent = self.repo.get_by_id(agent_id)
        if not agent:
            raise NotFoundError(f"Agent not found: {agent_id}")
        return agent

    def update_agent(self, agent_id: str, payload: AgentUpdate):
        agent = self.get_agent(agent_id)
        updates = payload.model_dump(exclude_none=True)
        if not updates:
            return agent
        return self.repo.update(agent, updates)

    def publish_agent(self, agent_id: str):
        agent = self.get_agent(agent_id)
        return self.repo.publish_version(agent)

    def get_latest_published_version(self, agent_id: str):
        version = self.repo.get_latest_version(agent_id)
        if not version:
            raise NotFoundError(f"Published version not found for agent: {agent_id}")
        return version

