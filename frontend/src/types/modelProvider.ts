export interface ProviderModelItem {
  id: number;
  model_name: string;
  label: string;
  model_type: string;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface ModelProviderItem {
  id: number;
  provider_key: string;
  display_name: string;
  provider_type: string;
  description: string;
  api_base: string;
  enabled: boolean;
  capabilities_json: string[];
  created_at: string;
  updated_at: string;
  is_configured: boolean;
  models: ProviderModelItem[];
}

export interface ModelCatalogItem {
  id: string;
  model_name: string;
  label: string;
  model_type: string;
  provider_key: string;
  provider_name: string;
  provider_type: string;
}

export interface ModelProviderSetupPayload {
  api_base?: string;
  api_key?: string;
  enabled?: boolean;
}

export interface ProviderModelPayload {
  model_name: string;
  label: string;
  model_type: string;
  enabled?: boolean;
}

export interface ProviderModelUpdatePayload {
  label?: string;
  model_type?: string;
  enabled?: boolean;
}
