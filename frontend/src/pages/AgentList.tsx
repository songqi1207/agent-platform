import { Button, Skeleton, Space, Tag, Typography, message } from "antd";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { listAgents, publishAgent } from "../api/agent";
import { listAgentKnowledgeBases } from "../api/knowledge";
import { listAgentTools } from "../api/tool";
import { PageHeader } from "../components/PageHeader";
import type { AgentItem } from "../types/agent";

type AgentMeta = {
  toolCount: number;
  kbCount: number;
};

export function AgentListPage() {
  const navigate = useNavigate();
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
    message.success("Agent published");
    loadData();
  };

  return (
    <div>
      <PageHeader
        title="Agent Management"
        description="Create, configure and publish your intelligent agent applications."
        extra={
          <Button type="primary" size="large" onClick={() => navigate("/agents/new")}>
            New Agent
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
                    {agent.description || "No description"}
                  </Typography.Text>
                </div>
                <Tag color={agent.status === "published" ? "green" : "gold"}>
                  {agent.status === "published" ? "Published" : "Draft"}
                </Tag>
              </div>

              <Space size={[8, 8]} wrap className="mb-3">
                <Tag>Model: {agent.model_name}</Tag>
                <Tag color={agent.use_rag ? "blue" : "default"}>RAG: {agent.use_rag ? "ON" : "OFF"}</Tag>
                <Tag color={agent.allow_tools ? "cyan" : "default"}>
                  Tools: {meta[agent.id]?.toolCount ?? 0}
                </Tag>
                <Tag>Knowledge: {meta[agent.id]?.kbCount ?? 0}</Tag>
              </Space>

              <Typography.Paragraph style={{ marginBottom: 12, color: "var(--text-muted)" }}>
                Updated: {new Date(agent.updated_at).toLocaleString()}
              </Typography.Paragraph>

              <Space wrap>
                <Button onClick={() => navigate(`/agents/${agent.id}/edit`)}>Edit</Button>
                <Button type="primary" onClick={() => onPublish(agent.id)}>
                  Publish
                </Button>
                <Button onClick={() => navigate(`/playground/${agent.id}`)}>Playground</Button>
              </Space>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

