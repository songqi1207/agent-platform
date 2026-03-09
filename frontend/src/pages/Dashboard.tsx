import { Card, Col, Row, Statistic } from "antd";
import { useEffect, useState } from "react";

import { listAgents } from "../api/agent";
import { PageHeader } from "../components/PageHeader";
import { useI18n } from "../i18n";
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
  const { t } = useI18n();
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
        title={t("dashboard.title")}
        description={t("dashboard.description")}
      />
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} md={8} lg={6}>
          <Card className="rounded-2xl">
            <Statistic title={t("dashboard.agentCount")} value={stats.agentCount} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={6}>
          <Card className="rounded-2xl">
            <Statistic title={t("dashboard.publishedCount")} value={stats.publishedCount} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={6}>
          <Card className="rounded-2xl">
            <Statistic title={t("dashboard.toolCount")} value={stats.toolCount} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={6}>
          <Card className="rounded-2xl">
            <Statistic title={t("dashboard.knowledgeCount")} value={stats.knowledgeCount} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={6}>
          <Card className="rounded-2xl">
            <Statistic title={t("dashboard.recentCalls")} value={stats.recentCalls} />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
