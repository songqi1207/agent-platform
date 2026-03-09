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

export async function updateTool(toolId: number, payload: Partial<Pick<ToolItem, "description" | "schema_json" | "tool_type" | "enabled">>) {
  const { data } = await http.put<ToolItem>(`/tools/${toolId}`, payload);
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

export async function replaceAgentTools(agentId: string, toolIds: number[]) {
  const { data } = await http.put(`/agents/${agentId}/tools`, { tool_ids: toolIds });
  return data;
}
