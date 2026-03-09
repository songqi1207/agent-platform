import { Empty, Form, Input, InputNumber, Select, Switch, Typography } from "antd";

import type { KnowledgeBaseItem } from "../../api/knowledge";
import type { ToolItem } from "../../api/tool";
import { useI18n } from "../../i18n";
import type { ModelCatalogItem } from "../../types/modelProvider";
import type { WorkflowInputFieldItem, WorkflowNodeItem } from "../../types/workflow";
import { WorkflowStartSchemaEditor } from "./WorkflowStartSchemaEditor";

type NodeType = "start" | "llm" | "retrieval" | "tool" | "if_else" | "parallel" | "join" | "loop" | "code" | "end";
type FieldKind = "text" | "textarea" | "number" | "select" | "multiselect" | "switch" | "boolean_select";

interface OptionItem {
  label: string;
  value: string | number | boolean;
}

interface FieldDescriptor {
  path: string;
  label: string;
  kind: FieldKind;
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
  options?: OptionItem[];
  hidden?: boolean;
}

interface SectionDescriptor {
  key: string;
  title: string;
  fields: FieldDescriptor[];
}

interface ToolSchemaProperty {
  type?: string;
  description?: string;
  enum?: Array<string | number | boolean>;
}

interface ToolSchemaShape {
  properties?: Record<string, ToolSchemaProperty>;
}

interface WorkflowNodeConfigFormProps {
  node: WorkflowNodeItem;
  models: ModelCatalogItem[];
  tools: ToolItem[];
  knowledgeBases: KnowledgeBaseItem[];
  onConfigChange: (nextConfig: Record<string, unknown>) => void;
}

function getValueByPath(source: Record<string, unknown>, path: string) {
  return path.split(".").reduce<unknown>((current, segment) => {
    if (!current || typeof current !== "object") return undefined;
    return (current as Record<string, unknown>)[segment];
  }, source);
}

function setValueByPath(source: Record<string, unknown>, path: string, value: unknown) {
  const result: Record<string, unknown> = { ...source };
  const segments = path.split(".");
  let current: Record<string, unknown> = result;

  for (let index = 0; index < segments.length - 1; index += 1) {
    const segment = segments[index];
    const existing = current[segment];
    current[segment] = existing && typeof existing === "object" && !Array.isArray(existing) ? { ...(existing as Record<string, unknown>) } : {};
    current = current[segment] as Record<string, unknown>;
  }

  current[segments[segments.length - 1]] = value;
  return result;
}

function isUnaryOperator(operator: string) {
  return ["empty", "not_empty", "is_true", "is_false"].includes(operator);
}

function buildToolArgFields(tool: ToolItem | undefined): FieldDescriptor[] {
  const schema = (tool?.schema_json ?? {}) as ToolSchemaShape;
  const properties = schema.properties ?? {};

  return Object.entries(properties).map(([key, property]) => {
    if (Array.isArray(property.enum) && property.enum.length > 0) {
      return {
        path: `args.${key}`,
        label: property.description || key,
        kind: "select",
        options: property.enum.map((item) => ({ label: String(item), value: item })),
      } satisfies FieldDescriptor;
    }

    if (property.type === "boolean") {
      return {
        path: `args.${key}`,
        label: property.description || key,
        kind: "switch",
      } satisfies FieldDescriptor;
    }

    if (property.type === "number" || property.type === "integer") {
      return {
        path: `args.${key}`,
        label: property.description || key,
        kind: "number",
      } satisfies FieldDescriptor;
    }

    return {
      path: `args.${key}`,
      label: property.description || key,
      kind: "text",
    } satisfies FieldDescriptor;
  });
}

export function WorkflowNodeConfigForm({
  node,
  models,
  tools,
  knowledgeBases,
  onConfigChange,
}: WorkflowNodeConfigFormProps) {
  const { t } = useI18n();
  const nodeType = node.node_type as NodeType;
  const config = (node.config_json ?? {}) as Record<string, unknown>;
  const operator = String(config.operator ?? "contains");
  const selectedTool = tools.find((item) => item.name === String(config.tool_name ?? ""));
  const toolArgFields = buildToolArgFields(selectedTool);

  const modelOptions: OptionItem[] = models.map((item) => ({
    label: `${item.label} · ${item.provider_name}`,
    value: item.model_name,
  }));
  const toolOptions: OptionItem[] = tools.filter((item) => item.enabled).map((item) => ({ label: item.name, value: item.name }));
  const knowledgeOptions: OptionItem[] = knowledgeBases.map((item) => ({ label: item.name, value: item.id }));

  const sectionMap: Record<NodeType, SectionDescriptor[]> = {
    start: [],
    llm: [
      {
        key: "llm-runtime",
        title: t("workflow.basicSettings"),
        fields: [
          { path: "model_name", label: t("common.model"), kind: "select", options: modelOptions },
          { path: "temperature", label: t("common.temperature"), kind: "number", min: 0, max: 2, step: 0.1 },
        ],
      },
      {
        key: "llm-prompt",
        title: t("workflow.promptField"),
        fields: [
          { path: "system_prompt", label: t("workbench.systemPrompt"), kind: "textarea", placeholder: t("workbench.promptEditorPlaceholder") },
          { path: "prompt", label: t("workflow.promptField"), kind: "textarea", placeholder: "{{input.message}}" },
        ],
      },
    ],
    retrieval: [
      {
        key: "retrieval-core",
        title: t("workflow.retrievalSettings"),
        fields: [
          { path: "query", label: t("workflow.queryField"), kind: "textarea", placeholder: "{{input.message}}" },
          { path: "top_k", label: t("workflow.topKField"), kind: "number", min: 1, max: 10, step: 1 },
          { path: "knowledge_base_ids", label: t("workbench.selectKnowledge"), kind: "multiselect", options: knowledgeOptions },
        ],
      },
    ],
    tool: [
      {
        key: "tool-core",
        title: t("workflow.toolSettings"),
        fields: [{ path: "tool_name", label: t("layout.menu.tools"), kind: "select", options: toolOptions }],
      },
      {
        key: "tool-args",
        title: t("workflow.toolArgsField"),
        fields: toolArgFields,
      },
    ],
    if_else: [
      {
        key: "if-core",
        title: t("workflow.conditionOperator"),
        fields: [
          { path: "left", label: t("workflow.conditionLeft"), kind: "textarea", placeholder: "{{input.message}}" },
          {
            path: "operator",
            label: t("workflow.conditionOperator"),
            kind: "select",
            options: [
              { label: "contains", value: "contains" },
              { label: "not contains", value: "not_contains" },
              { label: "equals", value: "eq" },
              { label: "not equals", value: "ne" },
              { label: ">", value: "gt" },
              { label: ">=", value: "gte" },
              { label: "<", value: "lt" },
              { label: "<=", value: "lte" },
              { label: "is true", value: "is_true" },
              { label: "is false", value: "is_false" },
              { label: "is empty", value: "empty" },
              { label: "is not empty", value: "not_empty" },
            ],
          },
          {
            path: "compare_as",
            label: t("workflow.conditionCompareAs"),
            kind: "select",
            options: [
              { label: "string", value: "string" },
              { label: "number", value: "number" },
              { label: "boolean", value: "boolean" },
            ],
            hidden: isUnaryOperator(operator),
          },
          {
            path: "right",
            label: t("workflow.conditionRight"),
            kind:
              String(config.compare_as ?? "string") === "number"
                ? "number"
                : String(config.compare_as ?? "string") === "boolean"
                  ? "boolean_select"
                  : "text",
            hidden: isUnaryOperator(operator),
          },
          {
            path: "case_sensitive",
            label: t("workflow.conditionCaseSensitive"),
            kind: "switch",
            hidden: isUnaryOperator(operator) || String(config.compare_as ?? "string") !== "string",
          },
        ],
      },
    ],
    parallel: [
      {
        key: "parallel-core",
        title: t("workflow.parallelMode"),
        fields: [
          { path: "mode", label: t("workflow.parallelMode"), kind: "select", options: [{ label: "fan_out", value: "fan_out" }] },
          { path: "concurrency_limit", label: t("workflow.parallelConcurrency"), kind: "number", min: 0, step: 1 },
          { path: "continue_on_error", label: t("workflow.parallelContinueOnError"), kind: "switch" },
        ],
      },
    ],
    join: [
      {
        key: "join-core",
        title: t("workflow.joinMode"),
        fields: [
          {
            path: "mode",
            label: t("workflow.joinMode"),
            kind: "select",
            options: [
              { label: "object", value: "object" },
              { label: "list", value: "list" },
              { label: "text", value: "text" },
            ],
          },
        ],
      },
    ],
    loop: [
      {
        key: "loop-source",
        title: t("workflow.loopItems"),
        fields: [
          { path: "items", label: t("workflow.loopItems"), kind: "textarea", placeholder: "{{nodes.retrieval.items}}" },
          { path: "item_alias", label: t("workflow.loopAlias"), kind: "text", placeholder: "item" },
          { path: "max_iterations", label: t("workflow.loopMaxIterations"), kind: "number", min: 0, step: 1 },
        ],
      },
      {
        key: "loop-template",
        title: t("workflow.loopTemplate"),
        fields: [
          { path: "template", label: t("workflow.loopTemplate"), kind: "textarea", placeholder: "{{loop.item}}" },
          {
            path: "result_mode",
            label: t("workflow.loopResultMode"),
            kind: "select",
            options: [
              { label: "list", value: "list" },
              { label: "join_text", value: "join_text" },
            ],
          },
        ],
      },
    ],
    code: [
      {
        key: "code-runtime",
        title: t("workflow.codeLanguage"),
        fields: [
          { path: "language", label: t("workflow.codeLanguage"), kind: "select", options: [{ label: "python", value: "python" }] },
        ],
      },
      {
        key: "code-editor",
        title: t("workflow.codeSnippet"),
        fields: [
          { path: "code", label: t("workflow.codeSnippet"), kind: "textarea", placeholder: "result = incoming" },
        ],
      },
    ],
    end: [
      {
        key: "end-output",
        title: t("workflow.outputField"),
        fields: [{ path: "output", label: t("workflow.outputField"), kind: "textarea", placeholder: "{{nodes}}" }],
      },
    ],
  };

  const sections = sectionMap[nodeType]
    .map((section) => ({
      ...section,
      fields: section.fields.filter((field) => !field.hidden),
    }))
    .filter((section) => section.fields.length > 0);

  const updateField = (path: string, value: unknown) => {
    const nextConfig = setValueByPath(config, path, value);
    if (path === "tool_name") {
      nextConfig.args = {};
    }
    onConfigChange(nextConfig);
  };

  const renderField = (field: FieldDescriptor) => {
    const currentValue = getValueByPath(config, field.path);

    if (field.kind === "textarea") {
      return (
        <Form.Item key={field.path} label={field.label}>
          <Input.TextArea
            rows={field.path === "system_prompt" || field.path === "prompt" || field.path === "left" || field.path === "output" || field.path === "code" ? 4 : 3}
            value={String(currentValue ?? "")}
            placeholder={field.placeholder}
            onChange={(event) => updateField(field.path, event.target.value)}
          />
        </Form.Item>
      );
    }

    if (field.kind === "number") {
      return (
        <Form.Item key={field.path} label={field.label}>
          <InputNumber
            className="w-full"
            min={field.min}
            max={field.max}
            step={field.step ?? 1}
            value={typeof currentValue === "number" ? currentValue : Number(currentValue ?? field.min ?? 0)}
            onChange={(value) => updateField(field.path, Number(value ?? 0))}
          />
        </Form.Item>
      );
    }

    if (field.kind === "select" || field.kind === "multiselect") {
      return (
        <Form.Item key={field.path} label={field.label}>
          <Select
            allowClear={field.kind === "select"}
            mode={field.kind === "multiselect" ? "multiple" : undefined}
            value={field.kind === "multiselect" ? (Array.isArray(currentValue) ? currentValue : []) : (currentValue as string | number | undefined)}
            options={field.options}
            onChange={(value) => updateField(field.path, value)}
          />
        </Form.Item>
      );
    }

    if (field.kind === "switch") {
      return (
        <Form.Item key={field.path} label={field.label} valuePropName="checked">
          <Switch checked={Boolean(currentValue)} onChange={(checked) => updateField(field.path, checked)} />
        </Form.Item>
      );
    }

    if (field.kind === "boolean_select") {
      return (
        <Form.Item key={field.path} label={field.label}>
          <Select
            value={typeof currentValue === "boolean" ? currentValue : String(currentValue ?? "false") === "true"}
            options={[
              { label: "true", value: true },
              { label: "false", value: false },
            ]}
            onChange={(value) => updateField(field.path, value)}
          />
        </Form.Item>
      );
    }

    return (
      <Form.Item key={field.path} label={field.label}>
        <Input value={String(currentValue ?? "")} placeholder={field.placeholder} onChange={(event) => updateField(field.path, event.target.value)} />
      </Form.Item>
    );
  };

  if (nodeType === "start") {
    const schemaFields = Array.isArray(config.input_schema) ? (config.input_schema as WorkflowInputFieldItem[]) : [];
    return (
      <WorkflowStartSchemaEditor
        fields={schemaFields}
        onChange={(fields) => onConfigChange({ ...config, input_schema: fields })}
      />
    );
  }

  return (
    <div>
      <Form layout="vertical">
        {sections.map((section, index) => (
          <div key={section.key} className={index > 0 ? "mt-5" : undefined}>
            <Typography.Title level={5} style={{ marginBottom: 8 }}>
              {section.title}
            </Typography.Title>
            {section.fields.map(renderField)}
          </div>
        ))}
      </Form>
      {nodeType === "tool" && toolArgFields.length === 0 ? (
        <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
          {t("workflow.noToolArgs")}
        </Typography.Paragraph>
      ) : null}
      {sections.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("workflow.configTitle")} /> : null}
    </div>
  );
}
