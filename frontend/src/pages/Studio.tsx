import { AppstoreAddOutlined, ApartmentOutlined, RobotOutlined } from "@ant-design/icons";
import { Button, Empty, Form, Input, Modal, Segmented, Skeleton, message } from "antd";
import axios from "axios";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { createAgent, listAgents } from "../api/agent";
import { listAgentKnowledgeBases } from "../api/knowledge";
import { listAgentTools } from "../api/tool";
import { createWorkflow, listWorkflows } from "../api/workflow";
import { useI18n } from "../i18n";
import type { AgentItem } from "../types/agent";
import type { WorkflowItem } from "../types/workflow";

type AppFilter = "all" | "agent" | "workflow" | "rag";
type AppType = "agent" | "workflow";

interface AgentMeta {
  toolCount: number;
  knowledgeCount: number;
}

interface CreateValues {
  name: string;
  description: string;
  type: AppType;
}

export function StudioPage() {
  const navigate = useNavigate();
  const { t, locale } = useI18n();
  const [agents, setAgents] = useState<AgentItem[]>([]);
  const [agentMeta, setAgentMeta] = useState<Record<string, AgentMeta>>({});
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<AppFilter>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form] = Form.useForm<CreateValues>();

  const loadData = async () => {
    setLoading(true);
    try {
      const [agentResult, workflowResult] = await Promise.allSettled([listAgents(), listWorkflows()]);
      const agentRows = agentResult.status === "fulfilled" ? agentResult.value : [];
      const workflowRows = workflowResult.status === "fulfilled" ? workflowResult.value : [];

      if (agentResult.status === "rejected") {
        const detail = axios.isAxiosError(agentResult.reason) ? agentResult.reason.response?.data?.detail : null;
        message.error(typeof detail === "string" ? detail : t("common.loadFailed"));
      }

      if (workflowResult.status === "rejected") {
        const detail = axios.isAxiosError(workflowResult.reason) ? workflowResult.reason.response?.data?.detail : null;
        message.warning(
          typeof detail === "string" ? `${t("studio.workflowUnavailable")}: ${detail}` : t("studio.workflowUnavailable")
        );
      }

      setAgents(agentRows);
      setWorkflows(workflowRows);

      const metaPairs = await Promise.all(
        agentRows.map(async (agent) => {
          const [tools, knowledge] = await Promise.all([
            listAgentTools(agent.id).catch(() => []),
            listAgentKnowledgeBases(agent.id).catch(() => []),
          ]);

          return [
            agent.id,
            {
              toolCount: tools.length,
              knowledgeCount: knowledge.length,
            },
          ] as const;
        })
      );

      setAgentMeta(Object.fromEntries(metaPairs));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const cards = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    const agentCards = agents.map((agent) => ({
      id: agent.id,
      type: "agent" as const,
      title: agent.name,
      description: agent.description,
      updatedAt: agent.updated_at,
      status: agent.status,
      model: agent.model_name,
      useRag: agent.use_rag,
      meta: agentMeta[agent.id],
    }));
    const workflowCards = workflows.map((workflow) => ({
      id: workflow.id,
      type: "workflow" as const,
      title: workflow.name,
      description: workflow.description,
      updatedAt: workflow.updated_at,
      status: workflow.status,
      version: workflow.version,
      nodes: workflow.nodes?.length ?? 0,
      edges: workflow.edges?.length ?? 0,
    }));

    return [...agentCards, ...workflowCards]
      .filter((item) => {
        if (filter === "agent" && item.type !== "agent") return false;
        if (filter === "workflow" && item.type !== "workflow") return false;
        if (filter === "rag" && !(item.type === "agent" && item.useRag)) return false;
        if (!keyword) return true;
        return `${item.title} ${item.description ?? ""}`.toLowerCase().includes(keyword);
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [agentMeta, agents, filter, search, workflows]);

  const openCreateModal = () => {
    form.setFieldsValue({ type: "agent", name: "", description: "" });
    setCreateOpen(true);
  };

  const onCreate = async () => {
    const values = await form.validateFields();
    setCreating(true);
    try {
      if (values.type === "workflow") {
        const workflow = await createWorkflow({
          name: values.name.trim(),
          description: values.description?.trim() ?? "",
        });
        message.success(t("common.createSuccess"));
        setCreateOpen(false);
        form.resetFields();
        navigate(`/studio/workflow/${workflow.id}`);
        return;
      }

      const agent = await createAgent({
        name: values.name.trim(),
        description: values.description?.trim() ?? "",
        system_prompt: "You are a helpful AI assistant.",
        model_name: "mock-gpt",
        temperature: 0.3,
        use_rag: false,
        allow_tools: false,
      });
      message.success(t("common.createSuccess"));
      setCreateOpen(false);
      form.resetFields();
      navigate(`/studio/agent/${agent.id}`);
    } catch (error) {
      const detail = axios.isAxiosError(error) ? error.response?.data?.detail : null;
      message.error(typeof detail === "string" ? detail : t("common.saveFailed"));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="workspace-page studio-page-dify">
      <div className="surface-panel studio-shell">
        <div className="studio-toolbar">
          <div>
            <div className="wb-section-eyebrow">{t("layout.menu.studio")}</div>
            <h1 className="page-title studio-page-title">{t("studio.title")}</h1>
            <p className="page-desc">{t("studio.description")}</p>
          </div>

          <div className="studio-toolbar-actions">
            <Input.Search
              allowClear
              placeholder={t("studio.searchPlaceholder")}
              className="studio-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Segmented<AppFilter>
              options={[
                { label: t("studio.typeAll"), value: "all" },
                { label: t("studio.typeAgent"), value: "agent" },
                { label: t("studio.typeWorkflow"), value: "workflow" },
                { label: t("studio.typeRag"), value: "rag" },
              ]}
              value={filter}
              onChange={(value) => setFilter(value as AppFilter)}
            />
            <Button type="primary" icon={<AppstoreAddOutlined />} onClick={openCreateModal}>
              {t("studio.newApp")}
            </Button>
          </div>
        </div>

        <div className="panel-scroll studio-stage">
          {loading ? (
            <div className="card-grid studio-grid">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="app-card">
                  <Skeleton active paragraph={{ rows: 4 }} />
                </div>
              ))}
            </div>
          ) : cards.length === 0 ? (
            <div className="flex h-full items-center justify-center py-12">
              <Empty description={t("studio.empty")} />
            </div>
          ) : (
            <div className="card-grid studio-grid">
              {cards.map((item) => (
                <button
                  key={`${item.type}-${item.id}`}
                  type="button"
                  className="app-card text-left"
                  onClick={() => navigate(item.type === "agent" ? `/studio/agent/${item.id}` : `/studio/workflow/${item.id}`)}
                >
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="rail-icon h-12 w-12 shrink-0">
                        {item.type === "agent" ? <RobotOutlined /> : <ApartmentOutlined />}
                      </div>
                      <div>
                        <h3 className="m-0 text-lg font-semibold">{item.title}</h3>
                        <p className="mt-1 text-sm text-[var(--text-muted)]">
                          {item.description || t("common.noDescription")}
                        </p>
                      </div>
                    </div>
                    <span className={`pill ${item.status === "published" ? "pill-sage" : "pill-purple"}`}>
                      {item.status === "published" ? t("common.published") : t("common.draft")}
                    </span>
                  </div>

                  <div className="meta-line mb-4">
                    <span className="pill pill-blue">
                      {item.type === "agent" ? t("studio.typeAgent") : t("studio.typeWorkflow")}
                    </span>
                    {item.type === "agent" ? (
                      <>
                        <span className="pill pill-coffee">{t("common.model")}: {item.model}</span>
                        <span className="pill pill-sage">{t("studio.metaTools")}: {item.meta?.toolCount ?? 0}</span>
                        <span className="pill pill-blue">{t("studio.metaKnowledge")}: {item.meta?.knowledgeCount ?? 0}</span>
                      </>
                    ) : (
                      <>
                        <span className="pill pill-coffee">{t("studio.metaVersion")}: {item.version}</span>
                        <span className="pill pill-blue">{t("workflow.nodes")}: {item.nodes}</span>
                        <span className="pill pill-purple">{t("workflow.connections")}: {item.edges}</span>
                      </>
                    )}
                  </div>

                  <p className="m-0 text-sm text-[var(--text-soft)]">
                    {t("common.updated")}: {new Date(item.updatedAt).toLocaleString(locale)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={createOpen}
        title={t("studio.createTitle")}
        onCancel={() => setCreateOpen(false)}
        onOk={onCreate}
        okText={t("common.create")}
        cancelText={t("common.cancel")}
        confirmLoading={creating}
      >
        <Form form={form} layout="vertical" initialValues={{ type: "agent" }}>
          <Form.Item name="type" label={t("studio.appType")} rules={[{ required: true }]}>
            <Segmented<AppType>
              options={[
                { label: t("studio.typeAgent"), value: "agent" },
                { label: t("studio.typeWorkflow"), value: "workflow" },
              ]}
            />
          </Form.Item>
          <Form.Item name="name" label={t("studio.appName")} rules={[{ required: true }]}>
            <Input placeholder={t("studio.appName")} />
          </Form.Item>
          <Form.Item name="description" label={t("studio.appDescription")}>
            <Input.TextArea rows={3} placeholder={t("studio.appDescription")} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

