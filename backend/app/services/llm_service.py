from sqlalchemy.orm import Session

from app.core.config import settings
from app.services.model_provider_service import ModelProviderService
from app.providers.openai_compatible import OpenAICompatibleProvider


class LLMService:
    """
    Default behavior:
    - model_name == "mock-gpt" or LLM_PROVIDER=mock: use local template response
    - otherwise call OpenAI-compatible /chat/completions
    """

    def __init__(self, db: Session | None = None):
        self.db = db
        self.provider_name = settings.llm_provider.lower().strip()
        self.runtime_name = settings.llm_runtime.lower().strip()

    @staticmethod
    def plan_tool_calls(user_input: str, allowed_tool_names: set[str]) -> list[dict]:
        text = user_input.strip()
        lower = text.lower()
        calls: list[dict] = []

        cn_time_tokens = ["\u51e0\u70b9", "\u65f6\u95f4", "\u73b0\u5728\u51e0\u70b9"]
        wants_time = any(token in text for token in cn_time_tokens) or "time" in lower
        if wants_time and "time_tool" in allowed_tool_names:
            calls.append({"name": "time_tool", "arguments": {}})

        cn_search = "\u641c\u7d22"
        wants_search = cn_search in text or "search" in lower
        if wants_search and "mock_search_tool" in allowed_tool_names:
            query = text
            if "search" in lower:
                idx = lower.find("search")
                query = text[idx + len("search") :].strip(": ") or text
            if cn_search in text:
                idx = text.find(cn_search)
                query = text[idx + len(cn_search) :].strip(": ") or text
            calls.append({"name": "mock_search_tool", "arguments": {"query": query}})

        return calls

    def generate_answer(
        self,
        *,
        model_name: str,
        temperature: float,
        system_prompt: str,
        user_input: str,
        history_count: int,
        tool_traces: list[dict],
        rag_context: list[str] | None = None,
    ) -> str:
        runtime_provider = self._resolve_runtime_provider(model_name)

        if model_name != "mock-gpt" and runtime_provider:
            if self.runtime_name == "langchain":
                try:
                    return self._generate_by_langchain(
                        model_name=model_name,
                        temperature=temperature,
                        system_prompt=system_prompt,
                        user_input=user_input,
                        tool_traces=tool_traces,
                        rag_context=rag_context or [],
                        api_base=runtime_provider["api_base"],
                        api_key=runtime_provider["api_key"],
                    )
                except Exception:
                    pass
            try:
                return self._generate_by_remote(
                    model_name=model_name,
                    temperature=temperature,
                    system_prompt=system_prompt,
                    user_input=user_input,
                    tool_traces=tool_traces,
                    rag_context=rag_context or [],
                    api_base=runtime_provider["api_base"],
                    api_key=runtime_provider["api_key"],
                )
            except Exception:
                fallback = self._generate_mock(
                    system_prompt=system_prompt,
                    user_input=user_input,
                    history_count=history_count,
                    tool_traces=tool_traces,
                    rag_context=rag_context,
                )
                return f"{fallback}\n[remote_llm_failed_fallback=true]"
        if model_name != "mock-gpt" and self.provider_name != "mock":
            if self.runtime_name == "langchain":
                try:
                    return self._generate_by_langchain(
                        model_name=model_name,
                        temperature=temperature,
                        system_prompt=system_prompt,
                        user_input=user_input,
                        tool_traces=tool_traces,
                        rag_context=rag_context or [],
                        api_base=settings.llm_api_base,
                        api_key=settings.llm_api_key,
                    )
                except Exception:
                    pass
            try:
                return self._generate_by_remote(
                    model_name=model_name,
                    temperature=temperature,
                    system_prompt=system_prompt,
                    user_input=user_input,
                    tool_traces=tool_traces,
                    rag_context=rag_context or [],
                    api_base=settings.llm_api_base,
                    api_key=settings.llm_api_key,
                )
            except Exception:
                fallback = self._generate_mock(
                    system_prompt=system_prompt,
                    user_input=user_input,
                    history_count=history_count,
                    tool_traces=tool_traces,
                    rag_context=rag_context,
                )
                return f"{fallback}\n[remote_llm_failed_fallback=true]"
        return self._generate_mock(
            system_prompt=system_prompt,
            user_input=user_input,
            history_count=history_count,
            tool_traces=tool_traces,
            rag_context=rag_context,
        )

    def _generate_by_remote(
        self,
        *,
        model_name: str,
        temperature: float,
        system_prompt: str,
        user_input: str,
        tool_traces: list[dict],
        rag_context: list[str],
        api_base: str,
        api_key: str,
    ) -> str:
        context_blocks = []
        if rag_context:
            context_blocks.append("RAG Context:\n" + "\n\n".join(rag_context[:3]))
        if tool_traces:
            tool_lines = [f"{item['name']}: {item['result']}" for item in tool_traces]
            context_blocks.append("Tool Results:\n" + "\n".join(tool_lines))

        user_message = user_input
        if context_blocks:
            user_message += "\n\n" + "\n\n".join(context_blocks)

        messages = [
            {
                "role": "system",
                "content": system_prompt or "You are a helpful AI assistant.",
            },
            {
                "role": "user",
                "content": user_message,
            },
        ]
        provider = OpenAICompatibleProvider(
            api_base=api_base,
            api_key=api_key,
        )
        return provider.chat_completion(
            model=model_name,
            messages=messages,
            temperature=temperature,
        )

    def _generate_by_langchain(
        self,
        *,
        model_name: str,
        temperature: float,
        system_prompt: str,
        user_input: str,
        tool_traces: list[dict],
        rag_context: list[str],
        api_base: str,
        api_key: str,
    ) -> str:
        from langchain_openai import ChatOpenAI

        context_blocks = []
        if rag_context:
            context_blocks.append("RAG Context:\n" + "\n\n".join(rag_context[:3]))
        if tool_traces:
            tool_lines = [f"{item['name']}: {item['result']}" for item in tool_traces]
            context_blocks.append("Tool Results:\n" + "\n".join(tool_lines))

        user_message = user_input
        if context_blocks:
            user_message += "\n\n" + "\n\n".join(context_blocks)

        client = ChatOpenAI(
            model=model_name,
            temperature=temperature,
            api_key=api_key or "ollama",
            base_url=api_base,
        )
        response = client.invoke(
            [
                ("system", system_prompt or "You are a helpful AI assistant."),
                ("human", user_message),
            ]
        )
        return self._normalize_langchain_content(response.content)

    def _resolve_runtime_provider(self, model_name: str) -> dict | None:
        if not self.db or model_name == "mock-gpt":
            return None

        provider_model = ModelProviderService(self.db).resolve_runtime_model(model_name)
        if not provider_model or not provider_model.provider:
            return None

        provider = provider_model.provider
        api_base = str(provider.api_base or "").strip()
        api_key = str(provider.api_key or "").strip()
        if provider.provider_key == "ollama":
            if not api_base:
                return None
        elif not api_key:
            return None

        return {
            "api_base": api_base or settings.llm_api_base,
            "api_key": api_key,
        }

    @staticmethod
    def _normalize_langchain_content(content) -> str:
        if isinstance(content, str):
            return content.strip()
        if isinstance(content, list):
            parts: list[str] = []
            for item in content:
                if isinstance(item, dict) and item.get("type") == "text":
                    parts.append(str(item.get("text", "")))
                else:
                    parts.append(str(item))
            return "\n".join(part for part in parts if part).strip()
        return str(content or "").strip()

    @staticmethod
    def _generate_mock(
        *,
        system_prompt: str,
        user_input: str,
        history_count: int,
        tool_traces: list[dict],
        rag_context: list[str] | None = None,
    ) -> str:
        prompt_hint = system_prompt.strip()[:80] or "system prompt not configured"
        rag_note = ""
        if rag_context:
            rag_note = f"\nRAG context: {rag_context[0]}"

        if tool_traces:
            summary = []
            for trace in tool_traces:
                summary.append(f"{trace['name']} => {trace['result']}")
            tool_text = "\n".join(summary)
            return (
                f"System prompt summary: {prompt_hint}\n"
                f"User question: {user_input}\n"
                f"Executed tools:\n{tool_text}\n"
                f"Generated answer based on tool results.{rag_note}"
            )

        return (
            f"System prompt summary: {prompt_hint}\n"
            f"Conversation history count: {history_count}\n"
            f"Question: {user_input}\n"
            f"This is the Mini Agent Platform MVP mock response.{rag_note}"
        )
