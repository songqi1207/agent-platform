export interface WorkflowNodeItem {
  id: string;
  node_type: string;
  node_name: string;
  position_x: number;
  position_y: number;
  config_json: Record<string, unknown>;
}

export interface WorkflowInputFieldOptionItem {
  label: string;
  value: string | number | boolean | null;
}

export interface WorkflowInputFieldItem {
  name: string;
  label: string;
  field_type: "text" | "textarea" | "number" | "boolean" | "select";
  required: boolean;
  default: string | number | boolean | null;
  placeholder: string;
  description: string;
  options: WorkflowInputFieldOptionItem[];
}

export interface WorkflowEdgeItem {
  id: string;
  source_node_id: string;
  target_node_id: string;
  source_handle: string;
  target_handle: string;
  condition_json: Record<string, unknown>;
}

export interface WorkflowVersionItem {
  id: number;
  workflow_id: string;
  version: number;
  name: string;
  description: string;
  graph_json: {
    nodes: WorkflowNodeItem[];
    edges: WorkflowEdgeItem[];
  };
  input_schema_json: WorkflowInputFieldItem[];
  created_at: string;
}

export interface WorkflowItem {
  id: string;
  name: string;
  description: string;
  status: "draft" | "published";
  version: number;
  created_at: string;
  updated_at: string;
  nodes: WorkflowNodeItem[];
  edges: WorkflowEdgeItem[];
  versions?: WorkflowVersionItem[];
}

export interface WorkflowRunStepItem {
  id: number;
  node_id: string;
  input_json: Record<string, unknown>;
  output_json: Record<string, unknown>;
  status: string;
  latency_ms: number;
  error_message: string;
}

export interface WorkflowRunItem {
  id: string;
  workflow_id: string;
  input_json: Record<string, unknown>;
  output_json: Record<string, unknown>;
  status: string;
  error_message: string;
  started_at: string;
  finished_at: string | null;
  steps: WorkflowRunStepItem[];
}

export interface WorkflowNodeLastRunItem {
  run_id: string;
  workflow_id: string;
  node_id: string;
  status: string;
  run_status: string;
  input_json: Record<string, unknown>;
  output_json: Record<string, unknown>;
  latency_ms: number;
  error_message: string;
  started_at: string;
  finished_at: string | null;
}

export interface PublishedWorkflowFormItem {
  workflow_id: string;
  version: number;
  name: string;
  description: string;
  input_schema_json: WorkflowInputFieldItem[];
}
