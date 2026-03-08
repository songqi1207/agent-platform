export interface ChatMessage {
  id: number;
  role: "user" | "assistant" | "tool";
  content: string;
  created_at: string;
}

export interface ChatCompletionResp {
  request_id: string;
  agent_id: string;
  session_id: string;
  answer: string;
  rag_used: boolean;
  latency_ms: number;
  tool_calls: Array<{
    name: string;
    arguments: Record<string, unknown>;
    result: Record<string, unknown>;
  }>;
}

