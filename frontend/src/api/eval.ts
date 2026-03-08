import { http } from "./http";

export interface EvalDatasetItem {
  id: string;
  name: string;
  description: string;
  created_at: string;
}

export interface EvalRunResponse {
  task_id: string;
  dataset_id: string;
  agent_id: string;
  status: string;
  average_score: number;
}

export interface EvalResultResponse {
  task_id: string;
  dataset_id: string;
  agent_id: string;
  status: string;
  average_score: number;
  created_at: string;
  finished_at: string | null;
  items: Array<{
    case_id: number;
    question: string;
    answer: string;
    score: number;
    reason: string;
  }>;
}

export async function listEvalDatasets() {
  const { data } = await http.get<EvalDatasetItem[]>("/eval/datasets");
  return data;
}

export async function createEvalDataset(payload: {
  name: string;
  description: string;
  cases: Array<{
    question: string;
    expected_answer: string;
    reference_keywords: string[];
  }>;
}) {
  const { data } = await http.post<EvalDatasetItem>("/eval/datasets", payload);
  return data;
}

export async function runEval(payload: { dataset_id: string; agent_id: string }) {
  const { data } = await http.post<EvalRunResponse>("/eval/run", payload);
  return data;
}

export async function getEvalResults(taskId: string) {
  const { data } = await http.get<EvalResultResponse>(`/eval/results/${taskId}`);
  return data;
}

