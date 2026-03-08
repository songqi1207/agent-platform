export interface AgentItem {
  id: string;
  name: string;
  description: string;
  system_prompt: string;
  model_name: string;
  temperature: number;
  use_rag: boolean;
  allow_tools: boolean;
  status: "draft" | "published";
  created_at: string;
  updated_at: string;
}

export interface AgentPayload {
  name: string;
  description: string;
  system_prompt: string;
  model_name: string;
  temperature: number;
  use_rag: boolean;
  allow_tools: boolean;
}

