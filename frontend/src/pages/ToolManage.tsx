import { Button, Card, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useEffect, useState } from "react";

import { PageHeader } from "../components/PageHeader";
import { listTools, type ToolItem } from "../api/tool";

export function ToolManagePage() {
  const [rows, setRows] = useState<ToolItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await listTools();
      setRows(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const columns: ColumnsType<ToolItem> = [
    { title: "ID", dataIndex: "id", key: "id", width: 80 },
    { title: "Name", dataIndex: "name", key: "name" },
    { title: "Description", dataIndex: "description", key: "description", ellipsis: true },
    { title: "Type", dataIndex: "tool_type", key: "tool_type" },
    {
      title: "Status",
      dataIndex: "enabled",
      key: "enabled",
      render: (value: boolean) => (value ? <Tag color="green">Enabled</Tag> : <Tag>Disabled</Tag>),
    },
    { title: "Created At", dataIndex: "created_at", key: "created_at", width: 200 },
  ];

  return (
    <div>
      <PageHeader
        title="Tool Management"
        description="View tool definitions and manage callable capabilities for agents."
        extra={<Button onClick={loadData}>Refresh</Button>}
      />
      <Card className="rounded-2xl">
        <Table rowKey="id" columns={columns} dataSource={rows} loading={loading} />
      </Card>
    </div>
  );
}
