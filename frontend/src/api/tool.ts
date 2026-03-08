import { http } from "./http";

export interface ToolItem {
  id: number;
  name: string;
  description: string;
  schema_json: Record<string, unknown>;
  tool_type: string;
  enabled: boolean;
  created_at: string;
}

export async function listTools() {
  const { data } = await http.get<ToolItem[]>("/tools");
  return data;
}

export async function listAgentTools(agentId: string) {
  const { data } = await http.get<ToolItem[]>(`/agents/${agentId}/tools`);
  return data;
}

export async function bindTool(agentId: string, toolId: number) {
  const { data } = await http.post(`/agents/${agentId}/tools/${toolId}/bind`);
  return data;
}
