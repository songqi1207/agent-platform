from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.agent import Agent, AgentVersion


class AgentRepository:
    def __init__(self, db: Session):
        self.db = db

    def create(self, payload: dict) -> Agent:
        agent = Agent(**payload)
        self.db.add(agent)
        self.db.commit()
        self.db.refresh(agent)
        return agent

    def get_by_id(self, agent_id: str) -> Agent | None:
        stmt = select(Agent).where(Agent.id == agent_id)
        return self.db.scalar(stmt)

    def list(self) -> list[Agent]:
        stmt = select(Agent).order_by(desc(Agent.updated_at))
        return list(self.db.scalars(stmt).all())

    def update(self, agent: Agent, updates: dict) -> Agent:
        for key, value in updates.items():
            setattr(agent, key, value)
        self.db.add(agent)
        self.db.commit()
        self.db.refresh(agent)
        return agent

    def get_latest_version(self, agent_id: str) -> AgentVersion | None:
        stmt = (
            select(AgentVersion)
            .where(AgentVersion.agent_id == agent_id)
            .order_by(desc(AgentVersion.version))
            .limit(1)
        )
        return self.db.scalar(stmt)

    def publish_version(self, agent: Agent) -> AgentVersion:
        latest = self.get_latest_version(agent.id)
        new_version = 1 if latest is None else latest.version + 1
        snapshot = AgentVersion(
            agent_id=agent.id,
            version=new_version,
            system_prompt=agent.system_prompt,
            model_name=agent.model_name,
            temperature=agent.temperature,
            use_rag=agent.use_rag,
            allow_tools=agent.allow_tools,
            config_json={
                "name": agent.name,
                "description": agent.description,
                "system_prompt": agent.system_prompt,
                "model_name": agent.model_name,
                "temperature": agent.temperature,
                "use_rag": agent.use_rag,
                "allow_tools": agent.allow_tools,
            },
        )
        agent.status = "published"
        self.db.add(snapshot)
        self.db.add(agent)
        self.db.commit()
        self.db.refresh(snapshot)
        self.db.refresh(agent)
        return snapshot

