import { Alert, Button, Card, Form, Input, InputNumber, Select, Space, Switch, Typography, message } from "antd";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { createAgent, getAgent, updateAgent } from "../api/agent";
import {
  bindKnowledgeBase,
  listAgentKnowledgeBases,
  listKnowledgeBases,
  type KnowledgeBaseItem,
} from "../api/knowledge";
import { bindTool, listAgentTools, listTools, type ToolItem } from "../api/tool";
import { PageHeader } from "../components/PageHeader";
import type { AgentPayload } from "../types/agent";

interface FormValues extends AgentPayload {
  tool_ids: number[];
  knowledge_base_ids: string[];
}

const defaultValues: FormValues = {
  name: "",
  description: "",
  system_prompt: "",
  model_name: "mock-gpt",
  temperature: 0.2,
  use_rag: false,
  allow_tools: false,
  tool_ids: [],
  knowledge_base_ids: [],
};

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="mb-4 rounded-2xl">
      <Typography.Title level={5} style={{ marginBottom: 0 }}>
        {title}
      </Typography.Title>
      <Typography.Paragraph style={{ color: "var(--text-muted)" }}>{hint}</Typography.Paragraph>
      {children}
    </Card>
  );
}

export function AgentEditPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [form] = Form.useForm<FormValues>();
  const [saving, setSaving] = useState(false);
  const [tools, setTools] = useState<ToolItem[]>([]);
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBaseItem[]>([]);

  useEffect(() => {
    (async () => {
      const [allTools, allKnowledge] = await Promise.all([listTools(), listKnowledgeBases()]);
      setTools(allTools);
      setKnowledgeBases(allKnowledge);

      if (id) {
        const [agent, boundTools, boundKnowledge] = await Promise.all([
          getAgent(id),
          listAgentTools(id).catch(() => []),
          listAgentKnowledgeBases(id).catch(() => []),
        ]);
        form.setFieldsValue({
          name: agent.name,
          description: agent.description,
          system_prompt: agent.system_prompt,
          model_name: agent.model_name,
          temperature: agent.temperature,
          use_rag: agent.use_rag,
          allow_tools: agent.allow_tools,
          tool_ids: boundTools.map((item) => item.id),
          knowledge_base_ids: boundKnowledge.map((item) => item.id),
        });
      } else {
        form.setFieldsValue(defaultValues);
      }
    })();
  }, [id, form]);

  const onSubmit = async (values: FormValues) => {
    setSaving(true);
    try {
      const payload: AgentPayload = {
        name: values.name,
        description: values.description,
        system_prompt: values.system_prompt,
        model_name: values.model_name,
        temperature: values.temperature,
        use_rag: values.use_rag,
        allow_tools: values.allow_tools,
      };

      const saved = id ? await updateAgent(id, payload) : await createAgent(payload);

      await Promise.all((values.tool_ids ?? []).map((toolId) => bindTool(saved.id, toolId)));
      await Promise.all(
        (values.knowledge_base_ids ?? []).map((knowledgeBaseId) => bindKnowledgeBase(saved.id, knowledgeBaseId))
      );

      message.success("Saved");
      navigate("/agents");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={id ? "Edit Agent" : "Create Agent"}
        description="Configure prompt, model parameters, tool capability and knowledge capability."
      />

      <Form layout="vertical" form={form} onFinish={onSubmit}>
        <Section title="Basic Information" hint="Define identity and purpose of this agent.">
          <Form.Item name="name" label="Name" rules={[{ required: true, message: "Name is required" }]}>
            <Input placeholder="Support Assistant" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={3} placeholder="What problem this agent solves." />
          </Form.Item>
        </Section>

        <Section title="Prompt Configuration" hint="System prompt controls behavior and tone.">
          <Form.Item name="system_prompt" label="System Prompt">
            <Input.TextArea rows={8} placeholder="You are a reliable assistant..." />
          </Form.Item>
        </Section>

        <Section title="Model Configuration" hint="Choose model and generation randomness.">
          <div className="grid gap-4 md:grid-cols-2">
            <Form.Item name="model_name" label="Model Name">
              <Input placeholder="mock-gpt / gpt-4o-mini / deepseek-chat" />
            </Form.Item>
            <Form.Item name="temperature" label="Temperature">
              <InputNumber min={0} max={2} step={0.1} style={{ width: "100%" }} />
            </Form.Item>
          </div>
        </Section>

        <Section title="Tool Capability" hint="Enable model tool calling and bind available tools.">
          <div className="mb-3">
            <Form.Item name="allow_tools" label="Allow tool calling" valuePropName="checked">
              <Switch />
            </Form.Item>
          </div>
          <Form.Item name="tool_ids" label="Bound Tools">
            <Select
              mode="multiple"
              placeholder="Select tools"
              options={tools.map((t) => ({ label: `${t.name} (${t.tool_type})`, value: t.id }))}
            />
          </Form.Item>
        </Section>

        <Section title="Knowledge Capability" hint="Enable RAG and bind knowledge bases for retrieval.">
          <div className="mb-3">
            <Form.Item name="use_rag" label="Enable RAG" valuePropName="checked">
              <Switch />
            </Form.Item>
          </div>
          <Form.Item name="knowledge_base_ids" label="Bound Knowledge Bases">
            <Select
              mode="multiple"
              placeholder="Select knowledge bases"
              options={knowledgeBases.map((kb) => ({ label: kb.name, value: kb.id }))}
            />
          </Form.Item>
          <Alert
            type="info"
            showIcon
            message="Current version supports binding on this page. Unbind can be added in a dedicated management flow."
          />
        </Section>

        <Space>
          <Button onClick={() => navigate("/agents")}>Cancel</Button>
          <Button type="primary" htmlType="submit" loading={saving}>
            Save
          </Button>
        </Space>
      </Form>
    </div>
  );
}

