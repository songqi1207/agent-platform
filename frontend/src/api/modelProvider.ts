import { http } from "./http";
import type {
  ModelCatalogItem,
  ModelProviderItem,
  ModelProviderSetupPayload,
  ProviderModelItem,
  ProviderModelPayload,
  ProviderModelUpdatePayload,
} from "../types/modelProvider";

export async function listModelProviders() {
  const { data } = await http.get<ModelProviderItem[]>("/model-providers");
  return data;
}

export async function setupModelProvider(providerKey: string, payload: ModelProviderSetupPayload) {
  const { data } = await http.put<ModelProviderItem>(`/model-providers/${providerKey}`, payload);
  return data;
}

export async function createProviderModel(providerKey: string, payload: ProviderModelPayload) {
  const { data } = await http.post<ProviderModelItem>(`/model-providers/${providerKey}/models`, payload);
  return data;
}

export async function updateProviderModel(modelId: number, payload: ProviderModelUpdatePayload) {
  const { data } = await http.put<ProviderModelItem>(`/provider-models/${modelId}`, payload);
  return data;
}

export async function listModelCatalog(modelType = "llm") {
  const { data } = await http.get<ModelCatalogItem[]>("/models/catalog", {
    params: { model_type: modelType },
  });
  return data;
}
