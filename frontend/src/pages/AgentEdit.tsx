import { Alert, Button, Card, Form, Input, InputNumber, Select, Space, Switch, Typography, message } from "antd";
import axios from "axios";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { createAgent, getAgent, updateAgent } from "../api/agent";
import {
  listAgentKnowledgeBases,
  listKnowledgeBases,
  replaceAgentKnowledgeBases,
  type KnowledgeBaseItem,
} from "../api/knowledge";
import { listAgentTools, listTools, replaceAgentTools, type ToolItem } from "../api/tool";
import { PageHeader } from "../components/PageHeader";
import { useI18n } from "../i18n";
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
  const { t } = useI18n();
  const [form] = Form.useForm<FormValues>();
  const [saving, setSaving] = useState(false);
  const [tools, setTools] = useState<ToolItem[]>([]);
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBaseItem[]>([]);

  useEffect(() => {
    (async () => {
      try {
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
      } catch (error) {
        const detail = axios.isAxiosError(error) ? error.response?.data?.detail : null;
        message.error(typeof detail === "string" ? detail : "Failed to load agent form data");
      }
    })();
  }, [id, form]);

  const onSubmit = async (values: FormValues) => {
    setSaving(true);
    try {
      const payload: AgentPayload = {
        name: values.name.trim(),
        description: values.description ?? "",
        system_prompt: values.system_prompt ?? "",
        model_name: values.model_name.trim(),
        temperature: values.temperature,
        use_rag: values.use_rag,
        allow_tools: values.allow_tools,
      };

      const saved = id ? await updateAgent(id, payload) : await createAgent(payload);
      await Promise.all([
        replaceAgentTools(saved.id, values.tool_ids ?? []),
        replaceAgentKnowledgeBases(saved.id, values.knowledge_base_ids ?? []),
      ]);

      message.success(t("agentEdit.saved"));
      navigate("/agents");
    } catch (error) {
      const detail = axios.isAxiosError(error) ? error.response?.data?.detail : null;
      message.error(typeof detail === "string" ? detail : "Failed to save agent");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={id ? t("agentEdit.editTitle") : t("agentEdit.createTitle")}
        description={t("agentEdit.description")}
      />

      <Form layout="vertical" form={form} onFinish={onSubmit}>
        <Section title={t("agentEdit.basicTitle")} hint={t("agentEdit.basicHint")}>
          <Form.Item name="name" label={t("common.name")} rules={[{ required: true, message: t("agentEdit.nameRequired") }]}>
            <Input placeholder={t("agentEdit.namePlaceholder")} />
          </Form.Item>
          <Form.Item name="description" label={t("common.description")}>
            <Input.TextArea rows={3} placeholder={t("agentEdit.descriptionPlaceholder")} />
          </Form.Item>
        </Section>

        <Section title={t("agentEdit.promptTitle")} hint={t("agentEdit.promptHint")}>
          <Form.Item name="system_prompt" label={t("common.systemPrompt")}>
            <Input.TextArea rows={8} placeholder={t("agentEdit.promptPlaceholder")} />
          </Form.Item>
        </Section>

        <Section title={t("agentEdit.modelTitle")} hint={t("agentEdit.modelHint")}>
          <div className="grid gap-4 md:grid-cols-2">
            <Form.Item name="model_name" label={t("common.modelName")}>
              <Input placeholder={t("agentEdit.modelPlaceholder")} />
            </Form.Item>
            <Form.Item name="temperature" label={t("playground.temperature")}>
              <InputNumber min={0} max={2} step={0.1} style={{ width: "100%" }} />
            </Form.Item>
          </div>
        </Section>

        <Section title={t("agentEdit.toolTitle")} hint={t("agentEdit.toolHint")}>
          <div className="mb-3">
            <Form.Item name="allow_tools" label={t("agentEdit.allowTools")} valuePropName="checked">
              <Switch />
            </Form.Item>
          </div>
          <Form.Item name="tool_ids" label={t("agentEdit.boundTools")}>
            <Select
              mode="multiple"
              placeholder={t("agentEdit.selectTools")}
              options={tools.map((t) => ({ label: `${t.name} (${t.tool_type})`, value: t.id }))}
            />
          </Form.Item>
        </Section>

        <Section title={t("agentEdit.knowledgeTitle")} hint={t("agentEdit.knowledgeHint")}>
          <div className="mb-3">
            <Form.Item name="use_rag" label={t("agentEdit.enableRag")} valuePropName="checked">
              <Switch />
            </Form.Item>
          </div>
          <Form.Item name="knowledge_base_ids" label={t("agentEdit.boundKnowledge")}>
            <Select
              mode="multiple"
              placeholder={t("agentEdit.selectKnowledge")}
              options={knowledgeBases.map((kb) => ({ label: kb.name, value: kb.id }))}
            />
          </Form.Item>
          <Alert
            type="info"
            showIcon
            message={t("agentEdit.bindingHint")}
          />
        </Section>

        <Space>
          <Button onClick={() => navigate("/agents")}>{t("common.cancel")}</Button>
          <Button type="primary" htmlType="submit" loading={saving}>
            {t("common.save")}
          </Button>
        </Space>
      </Form>
    </div>
  );
}
