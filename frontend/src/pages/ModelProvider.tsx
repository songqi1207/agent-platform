import {
  ApiOutlined,
  CloudServerOutlined,
  LinkOutlined,
  PlusOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { Button, Empty, Form, Input, Modal, Select, Switch, message } from "antd";
import axios from "axios";
import { useEffect, useMemo, useState } from "react";

import {
  createProviderModel,
  listModelProviders,
  setupModelProvider,
  updateProviderModel,
} from "../api/modelProvider";
import { useI18n } from "../i18n";
import { useThemeMode } from "../theme";
import type { ModelProviderItem, ProviderModelItem } from "../types/modelProvider";

interface SetupValues {
  api_base: string;
  api_key: string;
  enabled: boolean;
}

interface AddModelValues {
  model_name: string;
  label: string;
  model_type: string;
  enabled: boolean;
}

const settingSections = ["modelProvider", "appearance", "language"] as const;

export function ModelProviderPage() {
  const { t } = useI18n();
  const { themeMode, toggleThemeMode } = useThemeMode();
  const [providers, setProviders] = useState<ModelProviderItem[]>([]);
  const [search, setSearch] = useState("");
  const [setupOpen, setSetupOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedProviderKey, setSelectedProviderKey] = useState<string>();
  const [setupForm] = Form.useForm<SetupValues>();
  const [modelForm] = Form.useForm<AddModelValues>();

  const selectedProvider = useMemo(
    () => providers.find((item) => item.provider_key === selectedProviderKey) ?? null,
    [providers, selectedProviderKey]
  );

  const filteredProviders = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return providers;
    return providers.filter((item) => {
      const haystacks = [
        item.display_name,
        item.description,
        item.provider_key,
        ...item.capabilities_json,
        ...item.models.map((model) => `${model.label} ${model.model_name}`),
      ];
      return haystacks.join(" ").toLowerCase().includes(keyword);
    });
  }, [providers, search]);

  const getErrorMessage = (error: unknown, fallback: string) => {
    const detail = axios.isAxiosError(error) ? error.response?.data?.detail : null;
    return typeof detail === "string" ? detail : fallback;
  };

  const loadProviders = async () => {
    try {
      const rows = await listModelProviders();
      setProviders(rows);
      setSelectedProviderKey((current) => current ?? rows[0]?.provider_key);
    } catch (error) {
      message.error(getErrorMessage(error, t("common.loadFailed")));
    }
  };

  useEffect(() => {
    void loadProviders();
  }, []);

  const openSetup = (provider: ModelProviderItem) => {
    setSelectedProviderKey(provider.provider_key);
    setupForm.setFieldsValue({
      api_base: provider.api_base,
      api_key: "",
      enabled: provider.enabled,
    });
    setSetupOpen(true);
  };

  const openAddModel = (provider: ModelProviderItem) => {
    if (!provider.is_configured) {
      message.info(t("models.authorizeFirst"));
      return;
    }
    setSelectedProviderKey(provider.provider_key);
    modelForm.setFieldsValue({
      model_name: "",
      label: "",
      model_type: "llm",
      enabled: true,
    });
    setModelOpen(true);
  };

  const onSubmitSetup = async () => {
    if (!selectedProvider) return;
    const values = await setupForm.validateFields();
    const normalizedApiKey = values.api_key.trim();
    setSubmitting(true);
    try {
      await setupModelProvider(selectedProvider.provider_key, {
        api_base: values.api_base.trim(),
        ...(normalizedApiKey ? { api_key: normalizedApiKey } : {}),
        enabled: values.enabled,
      });
      message.success(t("common.saveSuccess"));
      setSetupOpen(false);
      await loadProviders();
    } catch (error) {
      message.error(getErrorMessage(error, t("common.saveFailed")));
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmitModel = async () => {
    if (!selectedProvider) return;
    const values = await modelForm.validateFields();
    setSubmitting(true);
    try {
      await createProviderModel(selectedProvider.provider_key, {
        model_name: values.model_name.trim(),
        label: values.label.trim(),
        model_type: values.model_type,
        enabled: values.enabled,
      });
      message.success(t("common.createSuccess"));
      setModelOpen(false);
      await loadProviders();
    } catch (error) {
      message.error(getErrorMessage(error, t("common.saveFailed")));
    } finally {
      setSubmitting(false);
    }
  };

  const onToggleProviderModel = async (providerModel: ProviderModelItem, enabled: boolean) => {
    try {
      await updateProviderModel(providerModel.id, { enabled });
      await loadProviders();
    } catch (error) {
      message.error(getErrorMessage(error, t("common.saveFailed")));
    }
  };

  const toggleProviderModels = (providerKey: string) => {
    setSelectedProviderKey((current) => (current === providerKey ? undefined : providerKey));
  };

  return (
    <div className="workspace-page settings-page-dify">
      <div className="settings-layout">
        <aside className="surface-panel settings-nav">
          <div className="settings-nav-title">{t("models.settings")}</div>
          <div className="settings-nav-group">{t("models.workspaceGroup")}</div>
          {settingSections.map((key) => (
            <div key={key} className={`settings-nav-item ${key === "modelProvider" ? "active" : ""}`}>
              <span className="settings-nav-icon">
                {key === "modelProvider" ? <CloudServerOutlined /> : key === "appearance" ? <ApiOutlined /> : <LinkOutlined />}
              </span>
              <span>{t(`models.sections.${key}`)}</span>
            </div>
          ))}
        </aside>

        <section className="surface-panel panel-scroll settings-main">
          <div className="settings-toolbar">
            <div>
              <div className="wb-section-eyebrow">{t("models.settings")}</div>
              <h1 className="page-title settings-page-title">{t("models.title")}</h1>
              <p className="page-desc">{t("models.description")}</p>
            </div>
            <div className="settings-toolbar-actions">
              <Input
                prefix={<SearchOutlined />}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("models.searchPlaceholder")}
                className="settings-search"
              />
              <Button onClick={() => message.info(t("models.systemSettingsSoon"))}>
                {t("models.systemSettings")}
              </Button>
            </div>
          </div>

          <div className="settings-inline-panels">
            <div className="provider-quota-card">
              <div className="settings-inline-title">{t("models.appearanceCard")}</div>
              <div className="provider-inline-row">
                <div>
                  <div className="provider-inline-label">{t("models.currentTheme")}</div>
                  <div className="provider-inline-value">
                    {themeMode === "dark" ? t("layout.actions.darkMode") : t("layout.actions.lightMode")}
                  </div>
                </div>
                <Button onClick={() => toggleThemeMode()}>{t("models.toggleTheme")}</Button>
              </div>
            </div>
          </div>

          <div className="provider-card-stack">
            {filteredProviders.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("models.empty")} />
            ) : (
              filteredProviders.map((provider) => {
                const isExpanded = selectedProviderKey === provider.provider_key;
                return (
                  <article key={provider.provider_key} className={`provider-card ${isExpanded ? "selected" : ""}`}>
                    <div className="provider-card-head">
                      <div className="provider-card-copy">
                        <div className="provider-logo">{provider.display_name.slice(0, 2).toUpperCase()}</div>
                        <div>
                          <div className="provider-name">{provider.display_name}</div>
                          <div className="provider-desc">{provider.description}</div>
                          <div className="meta-line mt-3">
                            {provider.capabilities_json.map((capability) => (
                              <span key={capability} className="pill pill-outline">
                                {capability}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="provider-status-box">
                        <span className={`pill ${provider.is_configured ? "pill-sage" : "pill-purple"}`}>
                          {provider.is_configured ? t("models.authorized") : t("models.unauthorized")}
                        </span>
                        <Button onClick={() => openSetup(provider)}>{t("models.setup")}</Button>
                      </div>
                    </div>

                    <div className="provider-footer">
                      <button
                        type="button"
                        className="provider-link-button"
                        onClick={() => toggleProviderModels(provider.provider_key)}
                      >
                        {isExpanded ? t("models.hideModels") : t("models.showModels")}
                      </button>
                      <Button type="text" icon={<PlusOutlined />} onClick={() => openAddModel(provider)}>
                        {t("models.addModel")}
                      </Button>
                    </div>

                    {isExpanded ? (
                      <div className="provider-model-list">
                        {provider.models.length === 0 ? (
                          <div className="provider-empty-hint">{t("models.noModels")}</div>
                        ) : (
                          provider.models.map((model) => (
                            <div key={model.id} className="provider-model-row">
                              <div>
                                <div className="provider-model-name">{model.label}</div>
                                <div className="provider-model-meta">
                                  {model.model_name} ¡¤ {model.model_type}
                                </div>
                              </div>
                              <Switch
                                checked={model.enabled}
                                onChange={(checked) => void onToggleProviderModel(model, checked)}
                              />
                            </div>
                          ))
                        )}
                      </div>
                    ) : null}
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>

      <Modal
        open={setupOpen}
        title={selectedProvider ? `${t("models.setup")} ${selectedProvider.display_name}` : t("models.setup")}
        onCancel={() => setSetupOpen(false)}
        onOk={onSubmitSetup}
        okText={t("common.saveChanges")}
        cancelText={t("common.cancel")}
        confirmLoading={submitting}
      >
        <Form form={setupForm} layout="vertical">
          <Form.Item name="api_base" label={t("models.apiBase")}>
            <Input placeholder={t("models.apiBasePlaceholder")} />
          </Form.Item>
          <Form.Item name="api_key" label={t("models.apiKey")}>
            <Input.Password placeholder={t("models.apiKeyPlaceholder")} />
          </Form.Item>
          <Form.Item name="enabled" label={t("common.enabled")} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={modelOpen}
        title={selectedProvider ? `${t("models.addModel")} ¡¤ ${selectedProvider.display_name}` : t("models.addModel")}
        onCancel={() => setModelOpen(false)}
        onOk={onSubmitModel}
        okText={t("common.create")}
        cancelText={t("common.cancel")}
        confirmLoading={submitting}
      >
        <Form form={modelForm} layout="vertical">
          <Form.Item name="model_name" label={t("models.modelName")} rules={[{ required: true }]}>
            <Input placeholder={t("models.modelNamePlaceholder")} />
          </Form.Item>
          <Form.Item name="label" label={t("models.modelLabel")} rules={[{ required: true }]}>
            <Input placeholder={t("models.modelLabelPlaceholder")} />
          </Form.Item>
          <Form.Item name="model_type" label={t("models.modelType")} rules={[{ required: true }]}>
            <Select
              options={[
                { label: "LLM", value: "llm" },
                { label: "Embedding", value: "text_embedding" },
                { label: "Rerank", value: "rerank" },
                { label: "TTS", value: "tts" },
              ]}
            />
          </Form.Item>
          <Form.Item name="enabled" label={t("common.enabled")} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

