import {
  ApiOutlined,
  ApartmentOutlined,
  FileTextOutlined,
  MonitorOutlined,
} from "@ant-design/icons";
import { Button, message } from "antd";

import { useI18n } from "../../i18n";
import type { WorkflowItem } from "../../types/workflow";

interface WorkflowEditorSidebarProps {
  workflow: WorkflowItem | null;
}

const sideItems = [
  { key: "orchestrate", icon: <ApartmentOutlined />, labelKey: "workflow.orchestrateNav", active: true },
  { key: "api", icon: <ApiOutlined />, labelKey: "workflow.apiAccessNav" },
  { key: "logs", icon: <FileTextOutlined />, labelKey: "workflow.logsNav" },
  { key: "monitoring", icon: <MonitorOutlined />, labelKey: "workflow.monitoringNav" },
] as const;

export function WorkflowEditorSidebar({ workflow }: WorkflowEditorSidebarProps) {
  const { t } = useI18n();

  return (
    <aside className="surface-panel workflow-app-sidebar">
      <div className="flow-profile-card flow-profile-card-v2">
        <div className="flow-profile-icon">
          {workflow?.name.slice(0, 1).toUpperCase() || "W"}
        </div>
        <div className="min-w-0">
          <div className="flow-profile-name">{workflow?.name || t("workflow.newWorkflow")}</div>
          <div className="flow-profile-subtitle">WORKFLOW</div>
        </div>
      </div>

      <div className="workflow-app-nav">
        {sideItems.map((item) => (
          <Button
            key={item.key}
            type="text"
            className={`workflow-app-nav-item ${item.active ? "active" : ""}`}
            onClick={() => {
              if (!item.active) {
                message.info(t("workflow.sideNavPending"));
              }
            }}
          >
            <span className="workflow-app-nav-icon">{item.icon}</span>
            <span>{t(item.labelKey)}</span>
          </Button>
        ))}
      </div>
    </aside>
  );
}

