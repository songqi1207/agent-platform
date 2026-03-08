from app.core.config import settings
from app.providers.openai_compatible import OpenAICompatibleProvider


class LLMService:
    """
    Default behavior:
    - model_name == "mock-gpt" or LLM_PROVIDER=mock: use local template response
    - otherwise call OpenAI-compatible /chat/completions
    """

    def __init__(self):
        self.provider_name = settings.llm_provider.lower().strip()
        self.remote_provider = OpenAICompatibleProvider(
            api_base=settings.llm_api_base,
            api_key=settings.llm_api_key,
        )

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
        if model_name != "mock-gpt" and self.provider_name != "mock":
            try:
                return self._generate_by_remote(
                    model_name=model_name,
                    temperature=temperature,
                    system_prompt=system_prompt,
                    user_input=user_input,
                    tool_traces=tool_traces,
                    rag_context=rag_context or [],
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
        return self.remote_provider.chat_completion(
            model=model_name,
            messages=messages,
            temperature=temperature,
        )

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

