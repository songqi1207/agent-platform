import { http } from "./http";
import type {
  PublishedWorkflowFormItem,
  WorkflowEdgeItem,
  WorkflowItem,
  WorkflowNodeItem,
  WorkflowNodeLastRunItem,
  WorkflowRunItem,
} from "../types/workflow";

export async function listWorkflows() {
  const { data } = await http.get<WorkflowItem[]>("/workflows");
  return data;
}

export async function getWorkflow(workflowId: string) {
  const { data } = await http.get<WorkflowItem>(`/workflows/${workflowId}`);
  return data;
}

export async function createWorkflow(payload: { name: string; description: string }) {
  const { data } = await http.post<WorkflowItem>("/workflows", payload);
  return data;
}

export async function updateWorkflow(workflowId: string, payload: { name?: string; description?: string }) {
  const { data } = await http.put<WorkflowItem>(`/workflows/${workflowId}`, payload);
  return data;
}

export async function saveWorkflowGraph(workflowId: string, payload: { nodes: WorkflowNodeItem[]; edges: WorkflowEdgeItem[] }) {
  const { data } = await http.put<{ workflow_id: string; nodes: WorkflowNodeItem[]; edges: WorkflowEdgeItem[] }>(
    `/workflows/${workflowId}/graph`,
    payload
  );
  return data;
}

export async function publishWorkflow(workflowId: string) {
  const { data } = await http.post(`/workflows/${workflowId}/publish`);
  return data;
}

export async function getPublishedWorkflowForm(workflowId: string) {
  const { data } = await http.get<PublishedWorkflowFormItem>(`/workflows/${workflowId}/published-form`);
  return data;
}

export async function runWorkflow(workflowId: string, payload: { input_json: Record<string, unknown> }) {
  const { data } = await http.post<WorkflowRunItem>(`/workflows/${workflowId}/run`, payload);
  return data;
}

export async function runWorkflowNode(workflowId: string, nodeId: string, payload: { input_json: Record<string, unknown> }) {
  const { data } = await http.post<WorkflowRunItem>(`/workflows/${workflowId}/nodes/${nodeId}/run`, payload);
  return data;
}

export async function getWorkflowNodeLastRun(workflowId: string, nodeId: string) {
  const { data } = await http.get<WorkflowNodeLastRunItem | null>(`/workflows/${workflowId}/nodes/${nodeId}/last-run`);
  return data;
}

export async function getWorkflowRun(runId: string) {
  const { data } = await http.get<WorkflowRunItem>(`/workflows/runs/${runId}`);
  return data;
}

