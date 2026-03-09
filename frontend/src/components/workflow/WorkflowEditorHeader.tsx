import { PlayCircleOutlined, PlusOutlined, ReloadOutlined, SaveOutlined } from "@ant-design/icons";
import { Button, Select } from "antd";

import { useI18n } from "../../i18n";
import type { WorkflowItem } from "../../types/workflow";

interface WorkflowEditorHeaderProps {
  workflow: WorkflowItem | null;
  workflows: WorkflowItem[];
  loading: boolean;
  saving: boolean;
  running: boolean;
  publishing: boolean;
  onBack: () => void;
  onSwitchWorkflow: (workflowId: string) => void;
  onCreateWorkflow: () => void;
  onRefresh: () => void;
  onSaveGraph: () => void;
  onTestRun: () => void;
  onPublish: () => void;
  formatTimestamp: (value?: string) => string;
}

export function WorkflowEditorHeader({
  workflow,
  workflows,
  loading,
  saving,
  running,
  publishing,
  onBack,
  onSwitchWorkflow,
  onCreateWorkflow,
  onRefresh,
  onSaveGraph,
  onTestRun,
  onPublish,
  formatTimestamp,
}: WorkflowEditorHeaderProps) {
  const { t } = useI18n();

  return (
    <div className="workflow-stage-meta-row">
      <div className="workflow-editor-titlebar">
        <div className="workflow-editor-switch">
          <Button type="text" className="workflow-back-link" onClick={onBack}>{t("layout.menu.studio")}</Button>
          <Select
            className="workflow-switcher"
            value={workflow?.id}
            options={workflows.map((item) => ({
              label: `${item.name} ¡¤ ${item.status === "published" ? t("common.published") : t("common.draft")}`,
              value: item.id,
            }))}
            placeholder={t("workflow.noWorkflow")}
            onChange={onSwitchWorkflow}
          />
          <Button icon={<PlusOutlined />} onClick={onCreateWorkflow}>
            {t("common.create")}
          </Button>
        </div>
        <div className="workflow-stage-statusline">
          <span>{t("workflow.autoSaved")}</span>
          <strong>{formatTimestamp(workflow?.updated_at)}</strong>
          <span className="workflow-stage-dot" />
          <span>{workflow?.status === "published" ? t("common.published") : t("common.draft")}</span>
        </div>
      </div>

      <div className="workflow-stage-actions">
        <Button icon={<ReloadOutlined />} onClick={onRefresh} disabled={loading} />
        <Button icon={<PlayCircleOutlined />} loading={running} onClick={onTestRun} disabled={!workflow}>
          {t("workflow.testRun")}
        </Button>
        <Button type="primary" loading={publishing} onClick={onPublish} disabled={!workflow}>
          {t("workflow.publish")}
        </Button>
        <Button icon={<SaveOutlined />} loading={saving} onClick={onSaveGraph} disabled={!workflow}>
          {t("workflow.saveGraph")}
        </Button>
      </div>
    </div>
  );
}

