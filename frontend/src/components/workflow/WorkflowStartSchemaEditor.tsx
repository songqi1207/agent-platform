import { Button, Form, Input, Select, Switch, Typography } from "antd";

import { useI18n } from "../../i18n";
import type { WorkflowInputFieldItem, WorkflowInputFieldOptionItem } from "../../types/workflow";

interface WorkflowStartSchemaEditorProps {
  fields: WorkflowInputFieldItem[];
  onChange: (fields: WorkflowInputFieldItem[]) => void;
}

const FIELD_TYPES: Array<WorkflowInputFieldItem["field_type"]> = ["text", "textarea", "number", "boolean", "select"];

function createEmptyField(index: number): WorkflowInputFieldItem {
  return {
    name: `field_${index + 1}`,
    label: "",
    field_type: "text",
    required: false,
    default: null,
    placeholder: "",
    description: "",
    options: [],
  };
}

function parseOptions(value: string): WorkflowInputFieldOptionItem[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label, rawValue] = line.includes(":") ? line.split(/:(.+)/, 2) : [line, line];
      return {
        label: label.trim(),
        value: rawValue.trim(),
      };
    });
}

function stringifyOptions(options: WorkflowInputFieldOptionItem[]) {
  return options.map((option) => `${option.label}:${String(option.value ?? "")}`).join("\n");
}

export function WorkflowStartSchemaEditor({ fields, onChange }: WorkflowStartSchemaEditorProps) {
  const { t } = useI18n();

  const updateField = (index: number, patch: Partial<WorkflowInputFieldItem>) => {
    const next = fields.map((field, currentIndex) =>
      currentIndex === index
        ? {
            ...field,
            ...patch,
          }
        : field
    );
    onChange(next);
  };

  const addField = () => {
    onChange([...fields, createEmptyField(fields.length)]);
  };

  const removeField = (index: number) => {
    onChange(fields.filter((_, currentIndex) => currentIndex !== index));
  };

  return (
    <div className="workflow-start-schema-editor">
      <div className="workflow-start-schema-head">
        <div>
          <div className="panel-title">{t("workflow.startInputSchemaTitle")}</div>
          <div className="panel-desc">{t("workflow.startInputSchemaDesc")}</div>
        </div>
        <Button onClick={addField}>{t("workflow.addInputField")}</Button>
      </div>

      {!fields.length ? <div className="wb-empty-inline">{t("workflow.startInputSchemaEmpty")}</div> : null}

      <div className="workflow-start-schema-list">
        {fields.map((field, index) => (
          <div key={`${field.name}-${index}`} className="workflow-start-schema-card">
            <div className="workflow-start-schema-grid">
              <Form.Item label={t("workflow.inputFieldName")}>
                <Input value={field.name} onChange={(event) => updateField(index, { name: event.target.value })} />
              </Form.Item>
              <Form.Item label={t("workflow.inputFieldLabel")}>
                <Input value={field.label} onChange={(event) => updateField(index, { label: event.target.value })} />
              </Form.Item>
              <Form.Item label={t("workflow.inputFieldType")}>
                <Select
                  value={field.field_type}
                  options={FIELD_TYPES.map((type) => ({
                    label: t(`workflow.inputFieldTypes.${type}`),
                    value: type,
                  }))}
                  onChange={(value) =>
                    updateField(index, {
                      field_type: value,
                      options: value === "select" ? field.options : [],
                    })
                  }
                />
              </Form.Item>
              <Form.Item label={t("workflow.inputFieldDefault")}>
                {field.field_type === "boolean" ? (
                  <Select
                    value={typeof field.default === "boolean" ? field.default : undefined}
                    allowClear
                    options={[
                      { label: "true", value: true },
                      { label: "false", value: false },
                    ]}
                    onChange={(value) => updateField(index, { default: value ?? null })}
                  />
                ) : (
                  <Input
                    value={field.default === null || field.default === undefined ? "" : String(field.default)}
                    onChange={(event) => updateField(index, { default: event.target.value || null })}
                  />
                )}
              </Form.Item>
              <Form.Item label={t("workflow.inputFieldPlaceholder")}>
                <Input
                  value={field.placeholder}
                  onChange={(event) => updateField(index, { placeholder: event.target.value })}
                />
              </Form.Item>
              <Form.Item label={t("workflow.inputFieldRequired")} valuePropName="checked">
                <Switch checked={field.required} onChange={(checked) => updateField(index, { required: checked })} />
              </Form.Item>
            </div>

            <Form.Item label={t("workflow.inputFieldDescription")}>
              <Input.TextArea
                rows={2}
                value={field.description}
                onChange={(event) => updateField(index, { description: event.target.value })}
              />
            </Form.Item>

            {field.field_type === "select" ? (
              <Form.Item label={t("workflow.inputFieldOptions")}>
                <Input.TextArea
                  rows={3}
                  value={stringifyOptions(field.options)}
                  onChange={(event) => updateField(index, { options: parseOptions(event.target.value) })}
                  placeholder={t("workflow.inputFieldOptionsHint")}
                />
              </Form.Item>
            ) : null}

            <div className="workflow-start-schema-actions">
              <Typography.Text type="secondary">
                {t("workflow.inputFieldIndex", { index: index + 1 })}
              </Typography.Text>
              <Button danger type="text" onClick={() => removeField(index)}>
                {t("workflow.removeInputField")}
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
