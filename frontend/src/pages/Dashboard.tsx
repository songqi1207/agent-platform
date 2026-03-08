import { Card, Col, Row, Statistic } from "antd";
import { useEffect, useState } from "react";

import { listAgents } from "../api/agent";
import { PageHeader } from "../components/PageHeader";
import { listKnowledgeBases } from "../api/knowledge";
import { listRunLogs } from "../api/log";
import { listTools } from "../api/tool";

interface Stats {
  agentCount: number;
  publishedCount: number;
  toolCount: number;
  knowledgeCount: number;
  recentCalls: number;
}

export function DashboardPage() {
  const [stats, setStats] = useState<Stats>({
    agentCount: 0,
    publishedCount: 0,
    toolCount: 0,
    knowledgeCount: 0,
    recentCalls: 0,
  });

  useEffect(() => {
    (async () => {
      const [agents, tools, logs, kbs] = await Promise.all([
        listAgents(),
        listTools(),
        listRunLogs(50),
        listKnowledgeBases(),
      ]);
      setStats({
        agentCount: agents.length,
        publishedCount: agents.filter((a) => a.status === "published").length,
        toolCount: tools.length,
        knowledgeCount: kbs.length,
        recentCalls: logs.length,
      });
    })();
  }, []);

  return (
    <div>
      <PageHeader
        title="Platform Overview"
        description="Track agent, tool, knowledge and call metrics in one place."
      />
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} md={8} lg={6}>
          <Card className="rounded-2xl">
            <Statistic title="Agents" value={stats.agentCount} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={6}>
          <Card className="rounded-2xl">
            <Statistic title="Published Agents" value={stats.publishedCount} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={6}>
          <Card className="rounded-2xl">
            <Statistic title="Tools" value={stats.toolCount} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={6}>
          <Card className="rounded-2xl">
            <Statistic title="Knowledge Bases" value={stats.knowledgeCount} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={6}>
          <Card className="rounded-2xl">
            <Statistic title="Recent Calls" value={stats.recentCalls} />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
