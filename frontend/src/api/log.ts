import { http } from "./http";

export interface RunLogItem {
  id: number;
  request_id: string;
  agent_id: string;
  session_id: string;
  input_text: string;
  output_text: string;
  rag_context_json: Array<Record<string, unknown>>;
  tool_trace_json: Array<Record<string, unknown>>;
  latency_ms: number;
  status: string;
  error_message: string | null;
  created_at: string;
}

export async function listRunLogs(limit = 20) {
  const { data } = await http.get<RunLogItem[]>("/logs", { params: { limit } });
  return data;
}

export async function getRunLog(requestId: string) {
  const { data } = await http.get<RunLogItem>(`/logs/${requestId}`);
  return data;
}
