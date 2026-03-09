import { Button, Card, Drawer, Grid, Space, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useEffect, useState } from "react";

import { listRunLogs, type RunLogItem } from "../api/log";
import { PageHeader } from "../components/PageHeader";
import { useI18n } from "../i18n";

export function LogsPage() {
  const screens = Grid.useBreakpoint();
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<RunLogItem[]>([]);
  const [selected, setSelected] = useState<RunLogItem | null>(null);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await listRunLogs(100);
      setRows(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const columns: ColumnsType<RunLogItem> = [
    { title: t("logs.requestId"), dataIndex: "request_id", key: "request_id", width: 260 },
    { title: t("logs.agent"), dataIndex: "agent_id", key: "agent_id", width: 220 },
    { title: t("logs.session"), dataIndex: "session_id", key: "session_id", width: 220 },
    {
      title: t("common.status"),
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (value: string) => (value === "success" ? t("common.success") : value === "error" ? t("common.error") : value),
    },
    { title: t("logs.latencyMs"), dataIndex: "latency_ms", key: "latency_ms", width: 120 },
    { title: t("logs.input"), dataIndex: "input_text", key: "input_text", width: 260, ellipsis: true },
    {
      title: t("common.createdAt"),
      dataIndex: "created_at",
      key: "created_at",
      width: 200,
      render: (value: string) => new Date(value).toLocaleString(locale),
    },
    {
      title: t("common.actions"),
      key: "actions",
      width: 100,
      render: (_, record) => (
        <Button size="small" onClick={() => setSelected(record)}>
          {t("common.detail")}
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t("logs.title")}
        description={t("logs.description")}
        extra={<Button onClick={loadData}>{t("common.refresh")}</Button>}
      />
      {screens.md ? (
        <Card className="table-shell rounded-2xl">
          <Table rowKey="id" columns={columns} dataSource={rows} loading={loading} scroll={{ x: 1500 }} />
        </Card>
      ) : (
        <div className="grid gap-4">
          {rows.map((row) => (
            <Card key={row.id} className="rounded-2xl">
              <Space direction="vertical" size={10} style={{ width: "100%" }}>
                <div className="flex items-start justify-between gap-3">
                  <Typography.Text strong>{row.request_id}</Typography.Text>
                  <Button size="small" onClick={() => setSelected(row)}>
                    {t("common.detail")}
                  </Button>
                </div>
                <Space size={[8, 8]} wrap>
                  <Tag>{t("logs.agent")}: {row.agent_id}</Tag>
                  <Tag>{t("logs.session")}: {row.session_id}</Tag>
                  <Tag>{t("common.status")}: {row.status === "success" ? t("common.success") : row.status === "error" ? t("common.error") : row.status}</Tag>
                  <Tag>{t("logs.latencyMs")}: {row.latency_ms}</Tag>
                </Space>
                <Typography.Paragraph ellipsis={{ rows: 2 }} style={{ marginBottom: 0 }}>
                  {row.input_text}
                </Typography.Paragraph>
                <Typography.Text style={{ color: "var(--text-muted)" }}>
                  {new Date(row.created_at).toLocaleString(locale)}
                </Typography.Text>
              </Space>
            </Card>
          ))}
        </div>
      )}
      <Drawer
        title={t("logs.logDetail")}
        open={!!selected}
        onClose={() => setSelected(null)}
        width={screens.md ? 720 : "100%"}
      >
        {selected ? (
          <Space direction="vertical" style={{ width: "100%" }}>
            <Typography.Text>
              <strong>{t("logs.requestId")}:</strong> {selected.request_id}
            </Typography.Text>
            <Typography.Text>
              <strong>{t("logs.session")}:</strong> {selected.session_id}
            </Typography.Text>
            <Typography.Text>
              <strong>{t("common.status")}:</strong>{" "}
              {selected.status === "success" ? t("common.success") : selected.status === "error" ? t("common.error") : selected.status}
            </Typography.Text>
            <Typography.Text>
              <strong>{t("playground.latency")}:</strong> {selected.latency_ms} ms
            </Typography.Text>
            <Typography.Paragraph>
              <strong>{t("logs.input")}:</strong> {selected.input_text}
            </Typography.Paragraph>
            <Typography.Paragraph>
              <strong>{t("logs.output")}:</strong> {selected.output_text}
            </Typography.Paragraph>
            <Typography.Paragraph>
              <strong>{t("logs.ragContext")}:</strong> {JSON.stringify(selected.rag_context_json, null, 2)}
            </Typography.Paragraph>
            <Typography.Paragraph>
              <strong>{t("logs.toolTrace")}:</strong> {JSON.stringify(selected.tool_trace_json, null, 2)}
            </Typography.Paragraph>
            {selected.error_message ? (
              <Typography.Paragraph>
                <strong>{t("logs.error")}:</strong> {selected.error_message}
              </Typography.Paragraph>
            ) : null}
          </Space>
        ) : null}
      </Drawer>
    </div>
  );
}
