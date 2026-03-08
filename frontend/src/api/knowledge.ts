import { http } from "./http";

export interface KnowledgeBaseItem {
  id: string;
  name: string;
  description: string;
  created_at: string;
}

export interface KnowledgeDocumentItem {
  id: string;
  knowledge_base_id: string;
  name: string;
  source_type: string;
  source_path: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export async function listKnowledgeBases() {
  const { data } = await http.get<KnowledgeBaseItem[]>("/knowledge/bases");
  return data;
}

export async function listAgentKnowledgeBases(agentId: string) {
  const { data } = await http.get<KnowledgeBaseItem[]>(`/agents/${agentId}/knowledge`);
  return data;
}

export async function createKnowledgeBase(payload: { name: string; description: string }) {
  const { data } = await http.post<KnowledgeBaseItem>("/knowledge/bases", payload);
  return data;
}

export async function uploadKnowledgeDocument(payload: { knowledge_base_id: string; file: File }) {
  const formData = new FormData();
  formData.append("knowledge_base_id", payload.knowledge_base_id);
  formData.append("file", payload.file);
  const { data } = await http.post<KnowledgeDocumentItem>("/knowledge/documents/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function listKnowledgeDocuments(knowledgeBaseId?: string) {
  const { data } = await http.get<KnowledgeDocumentItem[]>("/knowledge/documents", {
    params: { knowledge_base_id: knowledgeBaseId },
  });
  return data;
}

export async function indexKnowledgeDocument(docId: string) {
  const { data } = await http.post<{ document_id: string; status: string; chunk_count: number }>(
    `/knowledge/documents/${docId}/index`
  );
  return data;
}

export async function bindKnowledgeBase(agentId: string, knowledgeBaseId: string) {
  const { data } = await http.post(`/agents/${agentId}/knowledge/${knowledgeBaseId}/bind`);
  return data;
}
