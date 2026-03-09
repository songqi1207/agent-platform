import { Button, Skeleton, Space, Tag, Typography, message } from "antd";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { listAgents, publishAgent } from "../api/agent";
import { listAgentKnowledgeBases } from "../api/knowledge";
import { listAgentTools } from "../api/tool";
import { PageHeader } from "../components/PageHeader";
import { useI18n } from "../i18n";
import type { AgentItem } from "../types/agent";

type AgentMeta = {
  toolCount: number;
  kbCount: number;
};

export function AgentListPage() {
  const navigate = useNavigate();
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<AgentItem[]>([]);
  const [meta, setMeta] = useState<Record<string, AgentMeta>>({});
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await listAgents();
      setRows(data);
      const pairs = await Promise.all(
        data.map(async (agent) => {
          const [tools, kbs] = await Promise.all([
            listAgentTools(agent.id).catch(() => []),
            listAgentKnowledgeBases(agent.id).catch(() => []),
          ]);
          return [agent.id, { toolCount: tools.length, kbCount: kbs.length }] as const;
        })
      );
      setMeta(Object.fromEntries(pairs));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const onPublish = async (id: string) => {
    await publishAgent(id);
    message.success(t("agents.publishSuccess"));
    loadData();
  };

  return (
    <div>
      <PageHeader
        title={t("agents.title")}
        description={t("agents.description")}
        extra={
          <Button type="primary" size="large" onClick={() => navigate("/agents/new")}>
            {t("agents.newAgent")}
          </Button>
        }
      />

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="agent-card p-5">
              <Skeleton active paragraph={{ rows: 3 }} />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((agent) => (
            <div key={agent.id} className="agent-card p-5">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <Typography.Title level={5} style={{ margin: 0 }}>
                    {agent.name}
                  </Typography.Title>
                  <Typography.Text style={{ color: "var(--text-muted)" }}>
                    {agent.description || t("common.noDescription")}
                  </Typography.Text>
                </div>
                <Tag color={agent.status === "published" ? "green" : "gold"}>
                  {agent.status === "published" ? t("common.published") : t("common.draft")}
                </Tag>
              </div>

              <Space size={[8, 8]} wrap className="mb-3">
                <Tag>
                  {t("agents.model")}: {agent.model_name}
                </Tag>
                <Tag color={agent.use_rag ? "blue" : "default"}>
                  {t("agents.rag")}: {agent.use_rag ? t("common.on") : t("common.off")}
                </Tag>
                <Tag color={agent.allow_tools ? "cyan" : "default"}>
                  {t("agents.tools")}: {meta[agent.id]?.toolCount ?? 0}
                </Tag>
                <Tag>
                  {t("agents.knowledge")}: {meta[agent.id]?.kbCount ?? 0}
                </Tag>
              </Space>

              <Typography.Paragraph style={{ marginBottom: 12, color: "var(--text-muted)" }}>
                {t("common.updatedAt")}: {new Date(agent.updated_at).toLocaleString(locale)}
              </Typography.Paragraph>

              <Space wrap>
                <Button onClick={() => navigate(`/agents/${agent.id}/edit`)}>{t("common.edit")}</Button>
                <Button type="primary" onClick={() => onPublish(agent.id)}>
                  {t("common.publish")}
                </Button>
                <Button onClick={() => navigate(`/playground/${agent.id}`)}>{t("common.playground")}</Button>
              </Space>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
