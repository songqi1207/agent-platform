
import {
  AppstoreOutlined,
  BugOutlined,
  DatabaseOutlined,
  DeploymentUnitOutlined,
  EditOutlined,
  RocketOutlined,
  SettingOutlined,
  ThunderboltOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import {
  Alert,
  Button,
  Collapse,
  Drawer,
  Empty,
  Input,
  InputNumber,
  Select,
  Space,
  Switch,
  Typography,
  message,
} from "antd";
import axios from "axios";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";

import { getAgent, publishAgent, updateAgent } from "../api/agent";
import { createChatCompletion } from "../api/chat";
import {
  listAgentKnowledgeBases,
  listKnowledgeBases,
  replaceAgentKnowledgeBases,
  type KnowledgeBaseItem,
} from "../api/knowledge";
import { listModelCatalog } from "../api/modelProvider";
import { listAgentTools, listTools, replaceAgentTools, type ToolItem } from "../api/tool";
import { useI18n } from "../i18n";
import type { ModelCatalogItem } from "../types/modelProvider";
import type { AgentItem, AgentPayload } from "../types/agent";
import type { ChatCompletionResp } from "../types/chat";

type SectionKey = "overview" | "prompt" | "knowledge" | "tools" | "features" | "publish";

interface AgentDraft extends AgentPayload {
  name: string;
  description: string;
  tool_ids: number[];
  knowledge_base_ids: string[];
}

interface BubbleItem {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const sectionOrder: SectionKey[] = ["prompt", "knowledge", "tools", "features", "publish", "overview"];

function toAgentDraft(agent: AgentItem, toolIds: number[], knowledgeBaseIds: string[]): AgentDraft {
  return {
    name: agent.name,
    description: agent.description,
    system_prompt: agent.system_prompt,
    model_name: agent.model_name,
    temperature: agent.temperature,
    use_rag: agent.use_rag,
    allow_tools: agent.allow_tools,
    tool_ids: toolIds,
    knowledge_base_ids: knowledgeBaseIds,
  };
}

function createSessionSeed() {
  return globalThis.crypto?.randomUUID?.() ?? `session-${Date.now()}`;
}

export function AgentWorkbenchPage() {
  const { id } = useParams();
  const { t, locale } = useI18n();
  const [section, setSection] = useState<SectionKey>("prompt");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [agent, setAgent] = useState<AgentItem | null>(null);
  const [draft, setDraft] = useState<AgentDraft | null>(null);
  const [allTools, setAllTools] = useState<ToolItem[]>([]);
  const [allKnowledgeBases, setAllKnowledgeBases] = useState<KnowledgeBaseItem[]>([]);
  const [availableModels, setAvailableModels] = useState<ModelCatalogItem[]>([]);
  const [editBasicsOpen, setEditBasicsOpen] = useState(false);
  const [sessionId, setSessionId] = useState(createSessionSeed());
  const [messages, setMessages] = useState<BubbleItem[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [sending, setSending] = useState(false);
  const [lastRun, setLastRun] = useState<ChatCompletionResp | null>(null);

  const loadData = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [
        agentResult,
        boundToolsResult,
        boundKnowledgeResult,
        toolsResult,
        knowledgeBasesResult,
        modelCatalogResult,
      ] =
        await Promise.allSettled([
          getAgent(id),
          listAgentTools(id),
          listAgentKnowledgeBases(id),
          listTools(),
          listKnowledgeBases(),
          listModelCatalog("llm"),
        ]);

      if (agentResult.status !== "fulfilled") {
        throw agentResult.reason;
      }

      const agentRow = agentResult.value;
      const boundTools = boundToolsResult.status === "fulfilled" ? boundToolsResult.value : [];
      const boundKnowledge = boundKnowledgeResult.status === "fulfilled" ? boundKnowledgeResult.value : [];
      const tools = toolsResult.status === "fulfilled" ? toolsResult.value : [];
      const knowledgeBases = knowledgeBasesResult.status === "fulfilled" ? knowledgeBasesResult.value : [];
      const modelCatalog = modelCatalogResult.status === "fulfilled" ? modelCatalogResult.value : [];

      setAgent(agentRow);
      setDraft(toAgentDraft(agentRow, boundTools.map((item) => item.id), boundKnowledge.map((item) => item.id)));
      setAllTools(tools);
      setAllKnowledgeBases(knowledgeBases);
      setAvailableModels(modelCatalog);

      if (
        boundToolsResult.status !== "fulfilled" ||
        boundKnowledgeResult.status !== "fulfilled" ||
        toolsResult.status !== "fulfilled" ||
        knowledgeBasesResult.status !== "fulfilled" ||
        modelCatalogResult.status !== "fulfilled"
      ) {
        message.warning(t("workbench.partialLoad"));
      }
    } catch {
      message.error(t("common.loadFailed"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [id]);

  const selectedTools = useMemo(
    () => allTools.filter((item) => draft?.tool_ids.includes(item.id)),
    [allTools, draft?.tool_ids]
  );
  const selectedKnowledgeBases = useMemo(
    () => allKnowledgeBases.filter((item) => draft?.knowledge_base_ids.includes(item.id)),
    [allKnowledgeBases, draft?.knowledge_base_ids]
  );
  const modelOptions = useMemo(
    () => {
      const options = availableModels.map((item) => ({
        label: `${item.label} · ${item.provider_name}`,
        value: item.model_name,
      }));
      if (draft?.model_name && !options.some((item) => item.value === draft.model_name)) {
        options.unshift({ label: draft.model_name, value: draft.model_name });
      }
      return options;
    },
    [availableModels, draft?.model_name]
  );

  const persistDraft = async (notify = true) => {
    if (!id || !draft) return null;
    setSaving(true);
    try {
      const payload: AgentPayload = {
        name: draft.name.trim(),
        description: draft.description?.trim() ?? "",
        system_prompt: draft.system_prompt,
        model_name: draft.model_name.trim(),
        temperature: draft.temperature,
        use_rag: draft.use_rag,
        allow_tools: draft.allow_tools,
      };
      const saved = await updateAgent(id, payload);
      await Promise.all([
        replaceAgentTools(saved.id, draft.tool_ids),
        replaceAgentKnowledgeBases(saved.id, draft.knowledge_base_ids),
      ]);
      setAgent(saved);
      setDraft(toAgentDraft(saved, draft.tool_ids, draft.knowledge_base_ids));
      if (notify) {
        message.success(t("common.saveSuccess"));
      }
      return saved;
    } catch (error) {
      const detail = axios.isAxiosError(error) ? error.response?.data?.detail : null;
      message.error(typeof detail === "string" ? detail : t("common.saveFailed"));
      return null;
    } finally {
      setSaving(false);
    }
  };

  const onPublish = async () => {
    if (!id) return;
    setPublishing(true);
    try {
      const saved = await persistDraft(false);
      if (!saved) return;
      await publishAgent(id);
      await loadData();
      message.success(t("common.publishSuccess"));
    } finally {
      setPublishing(false);
    }
  };

  const onToggleTool = (toolId: number) => {
    setDraft((current) => {
      if (!current) return current;
      const exists = current.tool_ids.includes(toolId);
      return {
        ...current,
        tool_ids: exists ? current.tool_ids.filter((item) => item !== toolId) : [...current.tool_ids, toolId],
      };
    });
  };

  const onToggleKnowledge = (knowledgeBaseId: string) => {
    setDraft((current) => {
      if (!current) return current;
      const exists = current.knowledge_base_ids.includes(knowledgeBaseId);
      return {
        ...current,
        knowledge_base_ids: exists
          ? current.knowledge_base_ids.filter((item) => item !== knowledgeBaseId)
          : [...current.knowledge_base_ids, knowledgeBaseId],
      };
    });
  };

  const onSendDebug = async () => {
    if (!id || !agent || agent.status !== "published") return;
    const content = chatInput.trim();
    if (!content) return;

    setMessages((current) => [
      ...current,
      {
        id: globalThis.crypto?.randomUUID?.() ?? `user-${Date.now()}`,
        role: "user",
        content,
      },
    ]);
    setChatInput("");
    setSending(true);
    try {
      const result = await createChatCompletion({
        agent_id: id,
        session_id: sessionId,
        message: content,
      });
      setSessionId(result.session_id);
      setLastRun(result);
      setMessages((current) => [
        ...current,
        {
          id: globalThis.crypto?.randomUUID?.() ?? `assistant-${Date.now()}`,
          role: "assistant",
          content: result.answer,
        },
      ]);
    } catch (error) {
      const detail = axios.isAxiosError(error) ? error.response?.data?.detail : null;
      message.error(typeof detail === "string" ? detail : t("common.loadFailed"));
    } finally {
      setSending(false);
    }
  };

  const fillPromptTemplate = () => {
    setDraft((current) => {
      if (!current || current.system_prompt.trim()) return current;
      return {
        ...current,
        system_prompt: `You are ${current.name || "an AI assistant"}.\n\nFollow the system goal, use tools when allowed, and cite retrieved context when RAG is enabled.`,
      };
    });
  };

  const renderOverviewPanel = () => {
    if (!draft || !agent) return null;

    return (
      <div className="workbench-panel-stack">
        <div className="workbench-summary-grid">
          <div className="wb-metric-card">
            <span className="wb-metric-label">{t("workbench.statusCard")}</span>
            <strong className="wb-metric-value">{agent.status === "published" ? t("common.published") : t("common.draft")}</strong>
          </div>
          <div className="wb-metric-card">
            <span className="wb-metric-label">{t("workbench.overviewModel")}</span>
            <strong className="wb-metric-value">{draft.model_name}</strong>
          </div>
          <div className="wb-metric-card">
            <span className="wb-metric-label">{t("workbench.overviewLinkedKnowledge")}</span>
            <strong className="wb-metric-value">{selectedKnowledgeBases.length}</strong>
          </div>
          <div className="wb-metric-card">
            <span className="wb-metric-label">{t("workbench.overviewLinkedTools")}</span>
            <strong className="wb-metric-value">{selectedTools.length}</strong>
          </div>
        </div>

        <div className="wb-section-card">
          <div className="wb-section-head">
            <div>
              <div className="wb-section-eyebrow">{t("workbench.sectionCapsule")}</div>
              <h3 className="panel-title">{t("workbench.overviewSummary")}</h3>
            </div>
            <Button icon={<EditOutlined />} onClick={() => setEditBasicsOpen(true)}>{t("workbench.editBasics")}</Button>
          </div>
          <div className="wb-overview-grid">
            <div className="wb-soft-panel">
              <span className="kv-label">{t("common.name")}</span>
              <div className="kv-value">{draft.name}</div>
            </div>
            <div className="wb-soft-panel">
              <span className="kv-label">{t("common.updated")}</span>
              <div className="kv-value">{new Date(agent.updated_at).toLocaleString(locale)}</div>
            </div>
            <div className="wb-soft-panel wb-span-2">
              <span className="kv-label">{t("common.description")}</span>
              <div className="kv-value">{draft.description || t("common.noDescription")}</div>
            </div>
            <div className="wb-soft-panel wb-span-2">
              <span className="kv-label">{t("workbench.systemPrompt")}</span>
              <div className="kv-value wb-prewrap">{draft.system_prompt || t("common.noDescription")}</div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderPromptPanel = () => {
    if (!draft) return null;

    return (
      <div className="workbench-panel-stack">
        <div className="wb-section-card wb-editor-card">
          <div className="wb-section-head">
            <div>
              <div className="wb-section-eyebrow">{t("workbench.instructions")}</div>
              <h3 className="panel-title">{t("workbench.orchestrateTitle")}</h3>
              <p className="panel-desc">{t("workbench.promptHint")}</p>
            </div>
            <Button onClick={fillPromptTemplate}>{t("workbench.generateTemplate")}</Button>
          </div>
          <Input.TextArea
            className="wb-prompt-editor"
            rows={16}
            value={draft.system_prompt}
            onChange={(event) => setDraft((current) => (current ? { ...current, system_prompt: event.target.value } : current))}
            placeholder={t("workbench.promptEditorPlaceholder")}
          />
          <div className="wb-editor-foot">
            <span>{draft.system_prompt.length} chars</span>
            <span>{t("common.model")}: {draft.model_name}</span>
          </div>
        </div>

        <div className="wb-card-grid wb-card-grid-2">
          <div className="wb-section-card">
            <div className="wb-section-head compact">
              <div>
                <div className="wb-section-eyebrow">{t("workbench.modelSettings")}</div>
                <h3 className="panel-title">{t("common.model")}</h3>
              </div>
            </div>
            <div className="wb-form-grid">
              <div>
                <Typography.Text>{t("common.model")}</Typography.Text>
                <Select
                  className="mt-2"
                  value={draft.model_name}
                  options={modelOptions}
                  showSearch
                  popupMatchSelectWidth={false}
                  onChange={(value) => setDraft((current) => (current ? { ...current, model_name: value } : current))}
                />
              </div>
              <div>
                <Typography.Text>{t("common.temperature")}</Typography.Text>
                <InputNumber
                  min={0}
                  max={2}
                  step={0.1}
                  value={draft.temperature}
                  onChange={(value) => setDraft((current) => (current ? { ...current, temperature: Number(value ?? 0) } : current))}
                  style={{ width: "100%", marginTop: 8 }}
                />
              </div>
            </div>
          </div>

          <div className="wb-section-card">
            <div className="wb-section-head compact">
              <div>
                <div className="wb-section-eyebrow">{t("workbench.variableBlock")}</div>
                <h3 className="panel-title">{t("common.description")}</h3>
              </div>
            </div>
            <Input.TextArea
              rows={6}
              value={draft.description}
              onChange={(event) => setDraft((current) => (current ? { ...current, description: event.target.value } : current))}
              placeholder={t("workbench.descriptionPlaceholder")}
            />
          </div>
        </div>

        <div className="wb-card-grid wb-card-grid-2">
          <div className="wb-section-card">
            <div className="wb-section-head compact">
              <div>
                <div className="wb-section-eyebrow">{t("workbench.knowledgeAccess")}</div>
                <h3 className="panel-title">{t("workbench.sections.knowledge")}</h3>
              </div>
              <Switch
                checked={draft.use_rag}
                onChange={(checked) => setDraft((current) => (current ? { ...current, use_rag: checked } : current))}
              />
            </div>
            <div className="wb-inline-tags">
              {selectedKnowledgeBases.length ? (
                selectedKnowledgeBases.map((item) => (
                  <span key={item.id} className="pill pill-blue">{item.name}</span>
                ))
              ) : (
                <span className="wb-empty-inline">{t("workbench.boundKnowledgeEmpty")}</span>
              )}
            </div>
          </div>

          <div className="wb-section-card">
            <div className="wb-section-head compact">
              <div>
                <div className="wb-section-eyebrow">{t("workbench.toolAccess")}</div>
                <h3 className="panel-title">{t("workbench.sections.tools")}</h3>
              </div>
              <Switch
                checked={draft.allow_tools}
                onChange={(checked) => setDraft((current) => (current ? { ...current, allow_tools: checked } : current))}
              />
            </div>
            <div className="wb-inline-tags">
              {selectedTools.length ? (
                selectedTools.map((item) => (
                  <span key={item.id} className="pill pill-coffee">{item.name}</span>
                ))
              ) : (
                <span className="wb-empty-inline">{t("workbench.boundToolsEmpty")}</span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderKnowledgePanel = () => {
    if (!draft) return null;

    return (
      <div className="workbench-panel-stack">
        <div className="wb-section-card">
          <div className="wb-section-head">
            <div>
              <div className="wb-section-eyebrow">{t("workbench.knowledgeAccess")}</div>
              <h3 className="panel-title">{t("workbench.selectKnowledge")}</h3>
              <p className="panel-desc">{t("workbench.sectionHints.knowledge")}</p>
            </div>
            <Switch
              checked={draft.use_rag}
              onChange={(checked) => setDraft((current) => (current ? { ...current, use_rag: checked } : current))}
            />
          </div>
          <div className="wb-summary-strip">
            <div className="wb-summary-chip">
              <span>{t("common.status")}</span>
              <strong>{draft.use_rag ? t("common.enabled") : t("common.disabled")}</strong>
            </div>
            <div className="wb-summary-chip">
              <span>{t("workbench.overviewLinkedKnowledge")}</span>
              <strong>{selectedKnowledgeBases.length}</strong>
            </div>
          </div>
        </div>

        {allKnowledgeBases.length === 0 ? (
          <div className="wb-empty-state"><Empty description={t("workbench.boundKnowledgeEmpty")} /></div>
        ) : (
          <div className="selector-grid">
            {allKnowledgeBases.map((item) => {
              const active = draft.knowledge_base_ids.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`selector-card text-left ${active ? "active" : ""}`}
                  onClick={() => onToggleKnowledge(item.id)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="text-base font-semibold">{item.name}</h4>
                    <span className={`pill ${active ? "pill-sage" : "pill-purple"}`}>
                      {active ? t("common.on") : t("common.off")}
                    </span>
                  </div>
                  <p>{item.description || t("common.noDescription")}</p>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderToolsPanel = () => {
    if (!draft) return null;

    return (
      <div className="workbench-panel-stack">
        <div className="wb-section-card">
          <div className="wb-section-head">
            <div>
              <div className="wb-section-eyebrow">{t("workbench.toolAccess")}</div>
              <h3 className="panel-title">{t("workbench.selectTools")}</h3>
              <p className="panel-desc">{t("workbench.sectionHints.tools")}</p>
            </div>
            <Switch
              checked={draft.allow_tools}
              onChange={(checked) => setDraft((current) => (current ? { ...current, allow_tools: checked } : current))}
            />
          </div>
          <div className="wb-summary-strip">
            <div className="wb-summary-chip">
              <span>{t("common.status")}</span>
              <strong>{draft.allow_tools ? t("common.enabled") : t("common.disabled")}</strong>
            </div>
            <div className="wb-summary-chip">
              <span>{t("workbench.overviewLinkedTools")}</span>
              <strong>{selectedTools.length}</strong>
            </div>
          </div>
        </div>

        {allTools.length === 0 ? (
          <div className="wb-empty-state"><Empty description={t("workbench.boundToolsEmpty")} /></div>
        ) : (
          <div className="selector-grid">
            {allTools.map((item) => {
              const active = draft.tool_ids.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`selector-card text-left ${active ? "active" : ""}`}
                  onClick={() => onToggleTool(item.id)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="text-base font-semibold">{item.name}</h4>
                    <span className={`pill ${active ? "pill-sage" : "pill-purple"}`}>
                      {active ? t("common.on") : t("common.off")}
                    </span>
                  </div>
                  <p>{item.description || t("common.noDescription")}</p>
                  <div className="mt-3">
                    <span className="pill pill-coffee">{item.tool_type}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderFeaturesPanel = () => {
    if (!draft || !agent) return null;

    return (
      <div className="workbench-panel-stack">
        <div className="wb-card-grid wb-card-grid-2">
          <div className="wb-section-card">
            <div className="wb-toggle-row">
              <div>
                <h3 className="panel-title">{t("workbench.multiTurn")}</h3>
                <p className="panel-desc">{t("workbench.debugDescription")}</p>
              </div>
              <Switch checked disabled />
            </div>
          </div>
          <div className="wb-section-card">
            <div className="wb-toggle-row">
              <div>
                <h3 className="panel-title">{t("workbench.citations")}</h3>
                <p className="panel-desc">{t("workbench.citationsHint")}</p>
              </div>
              <Switch checked={draft.use_rag} disabled />
            </div>
          </div>
          <div className="wb-section-card">
            <div className="wb-toggle-row">
              <div>
                <h3 className="panel-title">{t("workbench.fileUpload")}</h3>
                <p className="panel-desc">{t("workbench.fileUploadHint")}</p>
              </div>
              <Switch checked={false} disabled />
            </div>
          </div>
          <div className="wb-section-card">
            <div className="wb-toggle-row">
              <div>
                <h3 className="panel-title">{t("workbench.publish")}</h3>
                <p className="panel-desc">{agent.status === "published" ? t("workbench.publishedLabel") : t("workbench.notPublished")}</p>
              </div>
              <span className={`pill ${agent.status === "published" ? "pill-sage" : "pill-purple"}`}>
                {agent.status === "published" ? t("common.published") : t("common.draft")}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderPublishPanel = () => {
    if (!draft || !agent) return null;

    return (
      <div className="workbench-panel-stack">
        <div className="wb-section-card">
          <div className="wb-section-head">
            <div>
              <div className="wb-section-eyebrow">{t("workbench.publishPanel")}</div>
              <h3 className="panel-title">{t("workbench.sections.publish")}</h3>
              <p className="panel-desc">{t("workbench.publishHint")}</p>
            </div>
            <Button type="primary" loading={publishing} onClick={onPublish}>{t("workbench.publishNow")}</Button>
          </div>
          <div className="wb-summary-strip">
            <div className="wb-summary-chip">
              <span>{t("common.status")}</span>
              <strong>{agent.status === "published" ? t("common.published") : t("common.draft")}</strong>
            </div>
            <div className="wb-summary-chip">
              <span>{t("common.updated")}</span>
              <strong>{new Date(agent.updated_at).toLocaleDateString(locale)}</strong>
            </div>
            <div className="wb-summary-chip">
              <span>{t("common.model")}</span>
              <strong>{draft.model_name}</strong>
            </div>
          </div>
        </div>
        <Alert type="info" showIcon message={t("workbench.runtimeNotice")} />
      </div>
    );
  };

  const renderCenterPanel = () => {
    if (section === "prompt") return renderPromptPanel();
    if (section === "knowledge") return renderKnowledgePanel();
    if (section === "tools") return renderToolsPanel();
    if (section === "features") return renderFeaturesPanel();
    if (section === "publish") return renderPublishPanel();
    return renderOverviewPanel();
  };

  return (
    <div className="workspace-page workbench-page-shell">
      {loading || !agent || !draft ? (
        <div className="surface-panel flex h-full items-center justify-center">
          <Typography.Text>{t("common.loading")}</Typography.Text>
        </div>
      ) : (
        <>
          <div className="workbench-topbar surface-panel">
            <div className="wb-topbar-copy">
              <div className="wb-breadcrumb">Studio <span>/</span> {draft.name}</div>
              <h1 className="wb-topbar-title">{t("workbench.topbarTitle")}</h1>
            </div>
            <div className="wb-topbar-actions">
              <span className="wb-chip-outline">{draft.model_name}</span>
              <Button icon={<SettingOutlined />} onClick={() => setEditBasicsOpen(true)}>{t("workbench.editBasics")}</Button>
              <Button loading={saving} onClick={() => void persistDraft()}>{t("workbench.saveDraft")}</Button>
              <Button type="primary" loading={publishing} onClick={onPublish}>{t("workbench.publish")}</Button>
            </div>
          </div>

          <div className="agent-workbench-grid">
            <aside className="surface-panel panel-scroll workbench-sidepanel">
              <div className="wb-app-card">
                <div className="wb-app-mark">{draft.name.slice(0, 1).toUpperCase() || "A"}</div>
                <div>
                  <div className="wb-app-name">{draft.name}</div>
                  <div className="wb-app-subtitle">{t("workbench.agentType")}</div>
                </div>
                <span className={`pill ${agent.status === "published" ? "pill-sage" : "pill-purple"}`}>
                  {agent.status === "published" ? t("common.published") : t("common.draft")}
                </span>
              </div>

              <div className="wb-side-nav">
                {sectionOrder.map((item) => {
                  const icon =
                    item === "prompt" ? <AppstoreOutlined /> :
                    item === "knowledge" ? <DatabaseOutlined /> :
                    item === "tools" ? <ToolOutlined /> :
                    item === "features" ? <ThunderboltOutlined /> :
                    item === "publish" ? <RocketOutlined /> :
                    <DeploymentUnitOutlined />;

                  return (
                    <button
                      key={item}
                      type="button"
                      className={`wb-side-nav-item ${section === item ? "active" : ""}`}
                      onClick={() => setSection(item)}
                    >
                      <span className="wb-side-nav-icon">{icon}</span>
                      <span className="wb-side-nav-copy">
                        <strong>{t(`workbench.sections.${item}`)}</strong>
                        <span>{t(`workbench.sectionHints.${item}`)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="wb-side-meta">
                <div className="wb-side-meta-item">
                  <span>{t("workbench.overviewLinkedKnowledge")}</span>
                  <strong>{selectedKnowledgeBases.length}</strong>
                </div>
                <div className="wb-side-meta-item">
                  <span>{t("workbench.overviewLinkedTools")}</span>
                  <strong>{selectedTools.length}</strong>
                </div>
                <div className="wb-side-meta-item">
                  <span>{t("common.updated")}</span>
                  <strong>{new Date(agent.updated_at).toLocaleDateString(locale)}</strong>
                </div>
              </div>
            </aside>

            <section className="surface-panel panel-scroll workbench-center-panel">{renderCenterPanel()}</section>

            <aside className="surface-panel panel-scroll workbench-debug-panel">
              <div className="wb-debug-head">
                <div>
                  <div className="wb-section-eyebrow">{t("workbench.previewCapsule")}</div>
                  <h3 className="panel-title">{t("workbench.debugTitle")}</h3>
                  <p className="panel-desc">{t("workbench.debugDescription")}</p>
                </div>
                <span className={`pill ${agent.status === "published" ? "pill-sage" : "pill-purple"}`}>
                  {agent.status === "published" ? t("common.published") : t("common.draft")}
                </span>
              </div>

              <Alert type="info" showIcon message={t("workbench.runtimeNotice")} className="mb-4" />

              <div className="wb-debug-session">
                <div>
                  <div className="text-xs text-[var(--text-soft)]">{t("workbench.sessionLabel")}</div>
                  <div className="text-sm font-medium">{sessionId}</div>
                </div>
                <Button
                  icon={<BugOutlined />}
                  onClick={() => {
                    setSessionId(createSessionSeed());
                    setMessages([]);
                    setLastRun(null);
                  }}
                >
                  {t("workbench.newSession")}
                </Button>
              </div>

              <div className="chat-messages wb-chat-area">
                {messages.length === 0 ? (
                  <div className="wb-chat-empty">
                    {agent.status === "published" ? t("workbench.chatPlaceholder") : t("workbench.publishedOnly")}
                  </div>
                ) : (
                  messages.map((item) => (
                    <div key={item.id} className={`chat-row ${item.role}`}>
                      <div className={`chat-bubble ${item.role}`}>{item.content}</div>
                    </div>
                  ))
                )}
              </div>

              <div className="chat-input-row wb-chat-input-row">
                <Input.TextArea
                  autoSize={{ minRows: 2, maxRows: 4 }}
                  value={chatInput}
                  onChange={(event) => setChatInput(event.target.value)}
                  placeholder={t("workbench.chatPlaceholder")}
                  disabled={agent.status !== "published"}
                />
                <Button type="primary" loading={sending} disabled={agent.status !== "published"} onClick={onSendDebug}>
                  {t("common.send")}
                </Button>
              </div>

              <Collapse
                ghost
                className="mt-4"
                items={[
                  {
                    key: "selected-tools",
                    label: t("workbench.sections.tools"),
                    children: selectedTools.length ? (
                      <div className="timeline-list">
                        {selectedTools.map((item) => (
                          <div key={item.id} className="timeline-item">
                            <strong>{item.name}</strong>
                            <div className="mt-2 text-sm text-[var(--text-muted)]">{item.description || t("common.noDescription")}</div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("workbench.boundToolsEmpty")} />
                    ),
                  },
                  {
                    key: "selected-knowledge",
                    label: t("workbench.sections.knowledge"),
                    children: selectedKnowledgeBases.length ? (
                      <div className="timeline-list">
                        {selectedKnowledgeBases.map((item) => (
                          <div key={item.id} className="timeline-item">
                            <strong>{item.name}</strong>
                            <div className="mt-2 text-sm text-[var(--text-muted)]">{item.description || t("common.noDescription")}</div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("workbench.boundKnowledgeEmpty")} />
                    ),
                  },
                  {
                    key: "retrieved",
                    label: t("workbench.retrieved"),
                    children: lastRun?.rag_used ? (
                      <div className="run-result">{t("workbench.ragUsed")}</div>
                    ) : (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("knowledge.retrievalEmpty")} />
                    ),
                  },
                  {
                    key: "trace",
                    label: t("workbench.trace"),
                    children: lastRun?.tool_calls?.length ? (
                      <div className="timeline-list">
                        {lastRun.tool_calls.map((call, index) => (
                          <div key={`${call.name}-${index}`} className="timeline-item">
                            <strong>{call.name}</strong>
                            <div className="mt-2 text-xs text-[var(--text-soft)]">{JSON.stringify(call.arguments, null, 2)}</div>
                            <div className="mt-2 text-sm text-[var(--text-muted)]">{JSON.stringify(call.result, null, 2)}</div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("workbench.traceEmpty")} />
                    ),
                  },
                  {
                    key: "last-answer",
                    label: t("workbench.lastAnswer"),
                    children: lastRun ? (
                      <div className="run-result">
                        {t("workbench.latency")}: {lastRun.latency_ms} ms
                        {"\n\n"}
                        {lastRun.answer}
                      </div>
                    ) : (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("workbench.lastAnswerEmpty")} />
                    ),
                  },
                ]}
              />
            </aside>
          </div>
        </>
      )}

      <Drawer open={editBasicsOpen} title={t("workbench.editBasicsTitle")} onClose={() => setEditBasicsOpen(false)} width={420}>
        {draft ? (
          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            <div>
              <Typography.Text>{t("common.name")}</Typography.Text>
              <Input
                className="mt-2"
                value={draft.name}
                onChange={(event) => setDraft((current) => (current ? { ...current, name: event.target.value } : current))}
              />
            </div>
            <div>
              <Typography.Text>{t("common.description")}</Typography.Text>
              <Input.TextArea
                rows={4}
                className="mt-2"
                value={draft.description}
                onChange={(event) => setDraft((current) => (current ? { ...current, description: event.target.value } : current))}
              />
            </div>
            <Button type="primary" onClick={() => setEditBasicsOpen(false)}>
              {t("common.close")}
            </Button>
          </Space>
        ) : null}
      </Drawer>
    </div>
  );
}


