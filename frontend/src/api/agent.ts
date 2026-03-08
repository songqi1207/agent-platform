import { http } from "./http";
import type { AgentItem, AgentPayload } from "../types/agent";

export async function listAgents() {
  const { data } = await http.get<AgentItem[]>("/agents");
  return data;
}

export async function getAgent(agentId: string) {
  const { data } = await http.get<AgentItem>(`/agents/${agentId}`);
  return data;
}

export async function createAgent(payload: AgentPayload) {
  const { data } = await http.post<AgentItem>("/agents", payload);
  return data;
}

export async function updateAgent(agentId: string, payload: Partial<AgentPayload>) {
  const { data } = await http.put<AgentItem>(`/agents/${agentId}`, payload);
  return data;
}

export async function publishAgent(agentId: string) {
  const { data } = await http.post(`/agents/${agentId}/publish`);
  return data;
}

