import { http } from "./http";
import type { ChatCompletionResp, ChatMessage } from "../types/chat";

export async function createChatCompletion(payload: {
  agent_id: string;
  session_id?: string;
  user_id?: string;
  message: string;
}) {
  const { data } = await http.post<ChatCompletionResp>("/chat/completions", payload);
  return data;
}

export async function getConversation(sessionId: string, agentId?: string) {
  const { data } = await http.get<{ session_id: string; agent_id: string; messages: ChatMessage[] }>(
    `/conversations/${sessionId}`,
    {
      params: {
        agent_id: agentId,
      },
    }
  );
  return data;
}

