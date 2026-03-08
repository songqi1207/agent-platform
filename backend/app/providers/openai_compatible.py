import httpx

from app.services.errors import BadRequestError


class OpenAICompatibleProvider:
    def __init__(self, *, api_base: str, api_key: str, timeout: int = 30):
        self.api_base = api_base.rstrip("/")
        self.api_key = api_key
        self.timeout = timeout

    def chat_completion(self, *, model: str, messages: list[dict], temperature: float) -> str:
        if not self.api_key:
            raise BadRequestError("LLM_API_KEY is required for non-mock models.")

        url = f"{self.api_base}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": model,
            "temperature": temperature,
            "messages": messages,
        }
        with httpx.Client(timeout=self.timeout) as client:
            resp = client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            body = resp.json()

        choices = body.get("choices") or []
        if not choices:
            raise BadRequestError("LLM response has no choices.")
        message = choices[0].get("message") or {}
        content = message.get("content")
        if isinstance(content, list):
            parts = []
            for item in content:
                if isinstance(item, dict) and item.get("type") == "text":
                    parts.append(str(item.get("text", "")))
            return "\n".join(parts).strip()
        return str(content or "").strip()

