import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { Empty, Input, Segmented } from "antd";
import type { DragEvent } from "react";

import { useI18n } from "../../i18n";
import type { ToolItem } from "../../api/tool";

type NodeType = "start" | "llm" | "retrieval" | "tool" | "if_else" | "parallel" | "join" | "loop" | "code" | "end";
type PaletteTab = "nodes" | "tools";

export interface WorkflowLibraryDragPayload {
  type: NodeType;
  label?: string;
  configOverride?: Record<string, unknown>;
}

interface WorkflowNodeLibraryProps {
  paletteTab: PaletteTab;
  paletteSearch: string;
  disabled: boolean;
  nodePalette: Array<{ type: NodeType }>;
  toolPalette: ToolItem[];
  onPaletteTabChange: (value: PaletteTab) => void;
  onPaletteSearchChange: (value: string) => void;
  onAddNode: (type: NodeType) => void;
  onAddTool: (tool: ToolItem) => void;
  onPaletteDragStart: (event: DragEvent<HTMLButtonElement>, payload: WorkflowLibraryDragPayload) => void;
  getNodeLabel: (type: NodeType) => string;
  pillClassForNodeType: (type: NodeType) => string;
}

export function WorkflowNodeLibrary({
  paletteTab,
  paletteSearch,
  disabled,
  nodePalette,
  toolPalette,
  onPaletteTabChange,
  onPaletteSearchChange,
  onAddNode,
  onAddTool,
  onPaletteDragStart,
  getNodeLabel,
  pillClassForNodeType,
}: WorkflowNodeLibraryProps) {
  const { t } = useI18n();

  return (
    <div className="workflow-library-panel surface-panel-soft">
      <div className="workflow-library-tabs">
        <Segmented<PaletteTab>
          size="middle"
          options={[
            { label: t("workflow.nodesTab"), value: "nodes" },
            { label: t("layout.menu.tools"), value: "tools" },
          ]}
          value={paletteTab}
          onChange={(value) => onPaletteTabChange(value as PaletteTab)}
        />
      </div>

      <Input
        allowClear
        prefix={<SearchOutlined />}
        value={paletteSearch}
        onChange={(event) => onPaletteSearchChange(event.target.value)}
        placeholder={t("workflow.searchNodePlaceholder")}
      />

      <div className="workflow-library-list panel-scroll">
        {paletteTab === "nodes" ? (
          nodePalette.map((item) => (
            <button
              key={item.type}
              type="button"
              draggable
              className="workflow-library-item"
              onClick={() => onAddNode(item.type)}
              onDragStart={(event) => onPaletteDragStart(event, { type: item.type })}
              disabled={disabled}
            >
              <div className="workflow-library-item-head">
                <div>
                  <div className="workflow-library-item-title">{getNodeLabel(item.type)}</div>
                  <div className="workflow-library-item-desc">{t("workflow.addNode")}</div>
                </div>
                <span className={`pill ${pillClassForNodeType(item.type)}`}>{getNodeLabel(item.type)}</span>
                <PlusOutlined />
              </div>
            </button>
          ))
        ) : toolPalette.length ? (
          toolPalette.map((tool) => (
            <button
              key={tool.id}
              type="button"
              draggable
              className="workflow-library-item"
              onClick={() => onAddTool(tool)}
              onDragStart={(event) =>
                onPaletteDragStart(event, {
                  type: "tool",
                  label: tool.name,
                  configOverride: { tool_name: tool.name, args: {} },
                })
              }
              disabled={disabled}
            >
              <div className="workflow-library-item-head">
                <div>
                  <div className="workflow-library-item-title">{tool.name}</div>
                  <div className="workflow-library-item-desc">{tool.description || t("common.noDescription")}</div>
                </div>
                <span className="pill pill-coffee">{t("workflow.nodeTypes.tool")}</span>
                <PlusOutlined />
              </div>
            </button>
          ))
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("tools.empty")} />
        )}
      </div>
    </div>
  );
}

