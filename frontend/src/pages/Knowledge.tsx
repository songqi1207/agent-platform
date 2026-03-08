import { Button, Card, Form, Input, Select, Space, Table, Tag, Typography, Upload, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import type { RcFile } from "antd/es/upload/interface";
import { useEffect, useState } from "react";

import { listAgents } from "../api/agent";
import { PageHeader } from "../components/PageHeader";
import {
  bindKnowledgeBase,
  createKnowledgeBase,
  indexKnowledgeDocument,
  listKnowledgeBases,
  listKnowledgeDocuments,
  uploadKnowledgeDocument,
  type KnowledgeBaseItem,
  type KnowledgeDocumentItem,
} from "../api/knowledge";

interface DocumentRow extends KnowledgeDocumentItem {
  kb_name: string;
}

export function KnowledgePage() {
  const [kbList, setKbList] = useState<KnowledgeBaseItem[]>([]);
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [agents, setAgents] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedKb, setSelectedKb] = useState<string>();
  const [selectedAgent, setSelectedAgent] = useState<string>();
  const [uploading, setUploading] = useState(false);
  const [createForm] = Form.useForm<{ name: string; description: string }>();

  const loadData = async () => {
    const [kbs, allAgents, allDocs] = await Promise.all([
      listKnowledgeBases(),
      listAgents(),
      listKnowledgeDocuments(),
    ]);
    setKbList(kbs);
    setAgents(allAgents.map((a) => ({ id: a.id, name: a.name })));
    const kbMap = new Map(kbs.map((item) => [item.id, item.name]));
    setDocs(
      allDocs.map((doc) => ({
        ...doc,
        kb_name: kbMap.get(doc.knowledge_base_id) || doc.knowledge_base_id,
      }))
    );
  };

  useEffect(() => {
    loadData();
  }, []);

  const onCreateKb = async () => {
    const values = await createForm.validateFields();
    await createKnowledgeBase(values);
    message.success("Knowledge base created");
    createForm.resetFields();
    loadData();
  };

  const onUpload = async (file: RcFile) => {
    if (!selectedKb) {
      message.error("Select a knowledge base first");
      return false;
    }
    setUploading(true);
    try {
      const doc = await uploadKnowledgeDocument({
        knowledge_base_id: selectedKb,
        file,
      });
      setDocs((prev) => [{ ...doc, kb_name: kbList.find((k) => k.id === selectedKb)?.name || selectedKb }, ...prev]);
      message.success("Uploaded");
    } finally {
      setUploading(false);
    }
    return false;
  };

  const onIndex = async (docId: string) => {
    const resp = await indexKnowledgeDocument(docId);
    setDocs((prev) => prev.map((item) => (item.id === docId ? { ...item, status: "indexed" } : item)));
    message.success(`Indexed: ${resp.chunk_count} chunks`);
  };

  const onBind = async () => {
    if (!selectedAgent || !selectedKb) {
      message.error("Select agent and knowledge base");
      return;
    }
    await bindKnowledgeBase(selectedAgent, selectedKb);
    message.success("Bound to agent");
  };

  const columns: ColumnsType<DocumentRow> = [
    { title: "Document ID", dataIndex: "id", key: "id", width: 260 },
    { title: "Name", dataIndex: "name", key: "name" },
    { title: "Knowledge Base", dataIndex: "kb_name", key: "kb_name" },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (value: string) => (value === "indexed" ? <Tag color="green">Indexed</Tag> : <Tag>{value}</Tag>),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_, record) => (
        <Button size="small" onClick={() => onIndex(record.id)}>
          Index
        </Button>
      ),
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <PageHeader
        title="Knowledge Base"
        description="Upload documents, build index, and bind to agents for RAG."
      />

      <Card title="Create Knowledge Base" className="rounded-2xl">
        <Space align="start" style={{ width: "100%", justifyContent: "space-between" }}>
          <Form form={createForm} layout="inline">
            <Form.Item name="name" rules={[{ required: true, message: "Name is required" }]}>
              <Input placeholder="product_docs" />
            </Form.Item>
            <Form.Item name="description">
              <Input placeholder="description" />
            </Form.Item>
            <Button type="primary" onClick={onCreateKb}>
              Create
            </Button>
          </Form>
          <Typography.Text>Total knowledge bases: {kbList.length}</Typography.Text>
        </Space>
      </Card>

      <Card title="Upload and Index Document" className="rounded-2xl">
        <Space wrap>
          <Select
            placeholder="Select knowledge base"
            style={{ width: 240 }}
            value={selectedKb}
            onChange={setSelectedKb}
            options={kbList.map((kb) => ({ label: kb.name, value: kb.id }))}
          />
          <Upload beforeUpload={onUpload} maxCount={1} showUploadList={false}>
            <Button loading={uploading}>Upload txt/md/pdf</Button>
          </Upload>
        </Space>
      </Card>

      <Card title="Bind Agent to Knowledge Base" className="rounded-2xl">
        <Space wrap>
          <Select
            placeholder="Select agent"
            style={{ width: 220 }}
            value={selectedAgent}
            onChange={setSelectedAgent}
            options={agents.map((a) => ({ label: a.name, value: a.id }))}
          />
          <Select
            placeholder="Select knowledge base"
            style={{ width: 240 }}
            value={selectedKb}
            onChange={setSelectedKb}
            options={kbList.map((kb) => ({ label: kb.name, value: kb.id }))}
          />
          <Button type="primary" onClick={onBind}>
            Bind
          </Button>
        </Space>
      </Card>

      <Card title="Document Index Records" className="rounded-2xl">
        <Table rowKey="id" columns={columns} dataSource={docs} />
      </Card>
    </Space>
  );
}
