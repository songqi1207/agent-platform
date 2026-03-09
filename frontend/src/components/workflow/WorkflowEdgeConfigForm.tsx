import { Form, Input, Select, Typography } from "antd";

import { useI18n } from "../../i18n";
import type { WorkflowEdgeItem, WorkflowNodeItem } from "../../types/workflow";

interface WorkflowEdgeConfigFormProps {
  edge: WorkflowEdgeItem;
  sourceNode: WorkflowNodeItem;
  targetNode: WorkflowNodeItem;
  onChange: (nextCondition: Record<string, unknown>, nextSourceHandle?: string) => void;
}

export function WorkflowEdgeConfigForm({
  edge,
  sourceNode,
  targetNode,
  onChange,
}: WorkflowEdgeConfigFormProps) {
  const { t } = useI18n();
  const condition = (edge.condition_json ?? {}) as Record<string, unknown>;
  const branch = String(edge.source_handle || condition.branch || "");
  const routeLabel = String(condition.label ?? "");
  const routeNote = String(condition.note ?? "");

  return (
    <Form layout="vertical">
      <Form.Item label={t("workflow.edgeSource")}>
        <Input value={sourceNode.node_name} disabled />
      </Form.Item>
      <Form.Item label={t("workflow.edgeTarget")}>
        <Input value={targetNode.node_name} disabled />
      </Form.Item>

      {sourceNode.node_type === "if_else" ? (
        <Form.Item label={t("workflow.edgeBranch")}>
          <Select
            value={branch || "true"}
            options={[
              { label: t("workflow.branchTrue"), value: "true" },
              { label: t("workflow.branchFalse"), value: "false" },
            ]}
            onChange={(value) =>
              onChange(
                {
                  ...condition,
                  branch: value,
                },
                value
              )
            }
          />
        </Form.Item>
      ) : null}

      {sourceNode.node_type === "parallel" ? (
        <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
          {t("workflow.parallelEdgeHint")}
        </Typography.Paragraph>
      ) : null}

      <Form.Item label={t("workflow.edgeLabel")}>
        <Input
          value={routeLabel}
          placeholder={t("workflow.edgeLabelPlaceholder")}
          onChange={(event) =>
            onChange({
              ...condition,
              label: event.target.value,
            })
          }
        />
      </Form.Item>

      <Form.Item label={t("workflow.edgeNote")}>
        <Input.TextArea
          rows={3}
          value={routeNote}
          placeholder={t("workflow.edgeNotePlaceholder")}
          onChange={(event) =>
            onChange({
              ...condition,
              note: event.target.value,
            })
          }
        />
      </Form.Item>
    </Form>
  );
}
