import json
import uuid
from time import perf_counter

from sqlalchemy.orm import Session

from app.repositories.conversation_repo import ConversationRepository
from app.schemas.chat import ChatCompletionRequest, ChatCompletionResponse, ChatToolCallTrace, ConversationRead
from app.schemas.knowledge import RetrieveRequest
from app.services.agent_service import AgentService
from app.services.knowledge_service import KnowledgeService
from app.services.llm_service import LLMService
from app.services.run_log_service import RunLogService
from app.services.tool_service import ToolService


class ChatService:
    def __init__(self, db: Session):
        self.db = db
        self.agent_service = AgentService(db)
        self.conversation_repo = ConversationRepository(db)
        self.tool_service = ToolService(db)
        self.run_log_service = RunLogService(db)
        self.knowledge_service = KnowledgeService(db)
        self.llm_service = LLMService(db)

    def complete(self, payload: ChatCompletionRequest) -> ChatCompletionResponse:
        request_id = str(uuid.uuid4())
        session_id = payload.session_id or str(uuid.uuid4())
        start = perf_counter()
        rag_context_json: list[dict] = []
        rag_context_texts: list[str] = []
        tool_traces: list[dict] = []

        try:
            self.agent_service.get_agent(payload.agent_id)
            version = self.agent_service.get_latest_published_version(payload.agent_id)

            conversation = self.conversation_repo.get_or_create_conversation(
                agent_id=payload.agent_id,
                session_id=session_id,
                user_id=payload.user_id,
            )
            self.conversation_repo.add_message(conversation.id, "user", payload.message)

            history = self.conversation_repo.list_messages(conversation.id, limit=50)

            if version.use_rag:
                retrieve_resp = self.knowledge_service.retrieve(
                    RetrieveRequest(
                        query=payload.message,
                        agent_id=payload.agent_id,
                        top_k=3,
                    )
                )
                rag_context_json = [
                    {
                        "chunk_id": item.chunk_id,
                        "document_id": item.document_id,
                        "score": item.score,
                        "text": item.text,
                    }
                    for item in retrieve_resp.items
                ]
                rag_context_texts = [item["text"] for item in rag_context_json]

            if version.allow_tools:
                enabled_tools = self.tool_service.list_agent_tools(payload.agent_id)
                enabled_tool_names = {tool.name for tool in enabled_tools}
                plans = self.llm_service.plan_tool_calls(payload.message, enabled_tool_names)
                for plan in plans:
                    result = self.tool_service.execute(plan["name"], plan.get("arguments", {}))
                    trace = {
                        "name": plan["name"],
                        "arguments": plan.get("arguments", {}),
                        "result": result,
                    }
                    tool_traces.append(trace)
                    self.conversation_repo.add_message(
                        conversation.id,
                        "tool",
                        content=json.dumps(result, ensure_ascii=False),
                        tool_call_json={
                            "name": plan["name"],
                            "arguments": plan.get("arguments", {}),
                        },
                    )

            answer = self.llm_service.generate_answer(
                model_name=version.model_name,
                temperature=version.temperature,
                system_prompt=version.system_prompt,
                user_input=payload.message,
                history_count=len(history),
                tool_traces=tool_traces,
                rag_context=rag_context_texts,
            )
            self.conversation_repo.add_message(conversation.id, "assistant", answer)

            latency_ms = int((perf_counter() - start) * 1000)
            self.run_log_service.create(
                request_id=request_id,
                agent_id=payload.agent_id,
                session_id=session_id,
                input_text=payload.message,
                output_text=answer,
                rag_context_json=rag_context_json,
                tool_trace_json=tool_traces,
                latency_ms=latency_ms,
                status="success",
                error_message=None,
            )
            return ChatCompletionResponse(
                request_id=request_id,
                agent_id=payload.agent_id,
                session_id=session_id,
                answer=answer,
                tool_calls=[ChatToolCallTrace(**trace) for trace in tool_traces],
                rag_used=bool(rag_context_json),
                latency_ms=latency_ms,
            )
        except Exception as exc:
            latency_ms = int((perf_counter() - start) * 1000)
            self.run_log_service.create(
                request_id=request_id,
                agent_id=payload.agent_id,
                session_id=session_id,
                input_text=payload.message,
                output_text="",
                rag_context_json=rag_context_json,
                tool_trace_json=tool_traces,
                latency_ms=latency_ms,
                status="failed",
                error_message=str(exc),
            )
            raise

    def get_conversation(self, session_id: str, agent_id: str | None = None) -> ConversationRead | None:
        conversation = self.conversation_repo.get_by_session_id(session_id, agent_id=agent_id)
        if not conversation:
            return None
        messages = self.conversation_repo.list_messages(conversation.id, limit=200)
        return ConversationRead(
            session_id=conversation.session_id,
            agent_id=conversation.agent_id,
            messages=messages,
        )
