import { Button, Card, Drawer, Space, Table, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useEffect, useState } from "react";

import { listRunLogs, type RunLogItem } from "../api/log";
import { PageHeader } from "../components/PageHeader";

export function LogsPage() {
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
    { title: "Request ID", dataIndex: "request_id", key: "request_id", width: 260 },
    { title: "Agent", dataIndex: "agent_id", key: "agent_id", width: 220 },
    { title: "Session", dataIndex: "session_id", key: "session_id", width: 220 },
    { title: "Status", dataIndex: "status", key: "status", width: 100 },
    { title: "Latency(ms)", dataIndex: "latency_ms", key: "latency_ms", width: 120 },
    { title: "Input", dataIndex: "input_text", key: "input_text", width: 260, ellipsis: true },
    { title: "Created At", dataIndex: "created_at", key: "created_at", width: 200 },
    {
      title: "Actions",
      key: "actions",
      width: 100,
      render: (_, record) => (
        <Button size="small" onClick={() => setSelected(record)}>
          Detail
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Run Logs"
        description="Inspect input/output, RAG snippets, tool traces and latency."
        extra={<Button onClick={loadData}>Refresh</Button>}
      />
      <Card className="rounded-2xl">
        <Table rowKey="id" columns={columns} dataSource={rows} loading={loading} scroll={{ x: 1500 }} />
      </Card>
      <Drawer title="Log Detail" open={!!selected} onClose={() => setSelected(null)} width={720}>
        {selected ? (
          <Space direction="vertical" style={{ width: "100%" }}>
            <Typography.Text>
              <strong>Request ID:</strong> {selected.request_id}
            </Typography.Text>
            <Typography.Text>
              <strong>Session:</strong> {selected.session_id}
            </Typography.Text>
            <Typography.Text>
              <strong>Status:</strong> {selected.status}
            </Typography.Text>
            <Typography.Text>
              <strong>Latency:</strong> {selected.latency_ms} ms
            </Typography.Text>
            <Typography.Paragraph>
              <strong>Input:</strong> {selected.input_text}
            </Typography.Paragraph>
            <Typography.Paragraph>
              <strong>Output:</strong> {selected.output_text}
            </Typography.Paragraph>
            <Typography.Paragraph>
              <strong>RAG Context:</strong> {JSON.stringify(selected.rag_context_json, null, 2)}
            </Typography.Paragraph>
            <Typography.Paragraph>
              <strong>Tool Trace:</strong> {JSON.stringify(selected.tool_trace_json, null, 2)}
            </Typography.Paragraph>
            {selected.error_message ? (
              <Typography.Paragraph>
                <strong>Error:</strong> {selected.error_message}
              </Typography.Paragraph>
            ) : null}
          </Space>
        ) : null}
      </Drawer>
    </div>
  );
}
