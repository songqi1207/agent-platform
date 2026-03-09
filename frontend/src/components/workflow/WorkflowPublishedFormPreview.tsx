import { Empty, Form, Input, Select, Switch } from "antd";

import { useI18n } from "../../i18n";
import type { PublishedWorkflowFormItem, WorkflowInputFieldItem } from "../../types/workflow";

interface WorkflowPublishedFormPreviewProps {
  form: PublishedWorkflowFormItem | null;
}

function renderPreviewField(field: WorkflowInputFieldItem) {
  if (field.field_type === "textarea") {
    return <Input.TextArea rows={3} disabled placeholder={field.placeholder || field.label} />;
  }
  if (field.field_type === "number") {
    return <Input disabled placeholder={field.placeholder || field.label} />;
  }
  if (field.field_type === "boolean") {
    return <Switch disabled checked={Boolean(field.default)} />;
  }
  if (field.field_type === "select") {
    return (
      <Select
        disabled
        placeholder={field.placeholder || field.label}
        options={field.options.map((option) => ({ label: option.label, value: option.value }))}
      />
    );
  }
  return <Input disabled placeholder={field.placeholder || field.label} />;
}

export function WorkflowPublishedFormPreview({ form }: WorkflowPublishedFormPreviewProps) {
  const { t } = useI18n();

  if (!form) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("workflow.publishedFormEmpty")} />;
  }

  return (
    <div className="workflow-published-form">
      <div className="panel-desc">
        {t("workflow.publishedFormVersion")} v{form.version}
      </div>
      {!form.input_schema_json.length ? (
        <div className="wb-empty-inline">{t("workflow.startInputSchemaEmpty")}</div>
      ) : (
        <Form layout="vertical" className="mt-4">
          {form.input_schema_json.map((field) => (
            <Form.Item key={field.name} label={field.label} required={field.required} tooltip={field.description || undefined}>
              {renderPreviewField(field)}
            </Form.Item>
          ))}
        </Form>
      )}
    </div>
  );
}
