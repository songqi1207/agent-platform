from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.conversation import Conversation, Message


class ConversationRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_or_create_conversation(self, agent_id: str, session_id: str, user_id: str | None) -> Conversation:
        stmt = select(Conversation).where(
            Conversation.agent_id == agent_id,
            Conversation.session_id == session_id,
        )
        conversation = self.db.scalar(stmt)
        if conversation:
            return conversation

        conversation = Conversation(agent_id=agent_id, session_id=session_id, user_id=user_id)
        self.db.add(conversation)
        self.db.commit()
        self.db.refresh(conversation)
        return conversation

    def get_by_session_id(self, session_id: str, agent_id: str | None = None) -> Conversation | None:
        stmt = select(Conversation).where(Conversation.session_id == session_id)
        if agent_id:
            stmt = stmt.where(Conversation.agent_id == agent_id)
        stmt = stmt.order_by(desc(Conversation.updated_at))
        return self.db.scalar(stmt)

    def add_message(
        self,
        conversation_id: int,
        role: str,
        content: str,
        tool_call_json: dict | None = None,
    ) -> Message:
        message = Message(
            conversation_id=conversation_id,
            role=role,
            content=content,
            tool_call_json=tool_call_json,
        )
        self.db.add(message)
        self.db.commit()
        self.db.refresh(message)
        return message

    def list_messages(self, conversation_id: int, limit: int = 50) -> list[Message]:
        stmt = (
            select(Message)
            .where(Message.conversation_id == conversation_id)
            .order_by(desc(Message.id))
            .limit(limit)
        )
        messages = list(self.db.scalars(stmt).all())
        messages.reverse()
        return messages

