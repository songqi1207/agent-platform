import { Button, Empty, Input, Segmented, Space, Typography } from "antd";

import type { KnowledgeBaseItem } from "../../api/knowledge";
import type { ToolItem } from "../../api/tool";
import { useI18n } from "../../i18n";
import type { ModelCatalogItem } from "../../types/modelProvider";
import type {
  PublishedWorkflowFormItem,
  WorkflowEdgeItem,
  WorkflowItem,
  WorkflowNodeItem,
  WorkflowNodeLastRunItem,
  WorkflowRunItem,
} from "../../types/workflow";
import { WorkflowEdgeConfigForm } from "./WorkflowEdgeConfigForm";
import { WorkflowNodeConfigForm } from "./WorkflowNodeConfigForm";
import { WorkflowPublishedFormPreview } from "./WorkflowPublishedFormPreview";

type NodeType = "start" | "llm" | "retrieval" | "tool" | "if_else" | "parallel" | "join" | "loop" | "code" | "end";
type InspectorTab = "settings" | "lastRun";

interface SelectedRouteItem {
  edgeId: string;
  branch: string;
  label: string;
  targetNode: WorkflowNodeItem;
}

interface WorkflowInspectorProps {
  draft: WorkflowItem | null;
  selectedNode: WorkflowNodeItem | null;
  selectedEdge: WorkflowEdgeItem | null;
  selectedEdgeSourceNode: WorkflowNodeItem | null;
  selectedEdgeTargetNode: WorkflowNodeItem | null;
  selectedRoutes: SelectedRouteItem[];
  inspectorTab: InspectorTab;
  configText: string;
  runInputText: string;
  runResult: WorkflowRunItem | null;
  nodeLastRun: WorkflowNodeLastRunItem | null;
  lastRunLoading: boolean;
  running: boolean;
  nodeRunning: boolean;
  models: ModelCatalogItem[];
  tools: ToolItem[];
  knowledgeBases: KnowledgeBaseItem[];
  publishedForm: PublishedWorkflowFormItem | null;
  onInspectorTabChange: (tab: InspectorTab) => void;
  onConfigTextChange: (value: string) => void;
  onRunInputTextChange: (value: string) => void;
  onApplyConfig: () => void;
  onRunWorkflow: () => void;
  onRunNode: () => void;
  onUpdateSelectedNode: (patch: Partial<WorkflowNodeItem>) => void;
  onReplaceSelectedNodeConfig: (nextConfig: Record<string, unknown>) => void;
  onReplaceSelectedEdgeConfig: (nextCondition: Record<string, unknown>, nextSourceHandle?: string) => void;
  getNodeLabel: (type: NodeType) => string;
  getBranchLabel: (branch: string) => string;
  pillClassForNodeType: (type: NodeType) => string;
  describeNode: (node: WorkflowNodeItem) => string;
  configExample: (type: NodeType) => string;
  formatTimestamp: (value?: string) => string;
}

function statusPillClass(status?: string) {
  if (status === "success") return "pill-sage";
  if (status === "success_with_errors") return "pill-coffee";
  if (status === "skipped") return "pill-outline";
  return "pill-purple";
}

export function WorkflowInspector({
  draft,
  selectedNode,
  selectedEdge,
  selectedEdgeSourceNode,
  selectedEdgeTargetNode,
  selectedRoutes,
  inspectorTab,
  configText,
  runInputText,
  runResult,
  nodeLastRun,
  lastRunLoading,
  running,
  nodeRunning,
  models,
  tools,
  knowledgeBases,
  publishedForm,
  onInspectorTabChange,
  onConfigTextChange,
  onRunInputTextChange,
  onApplyConfig,
  onRunWorkflow,
  onRunNode,
  onUpdateSelectedNode,
  onReplaceSelectedNodeConfig,
  onReplaceSelectedEdgeConfig,
  getNodeLabel,
  getBranchLabel,
  pillClassForNodeType,
  describeNode,
  configExample,
  formatTimestamp,
}: WorkflowInspectorProps) {
  const { t } = useI18n();

  const inspectorTitle = selectedEdge
    ? `${selectedEdgeSourceNode?.node_name || "?"} ¡ú ${selectedEdgeTargetNode?.node_name || "?"}`
    : selectedNode?.node_name || t("workflow.configTitle");
  const inspectorDescription = selectedEdge
    ? String(selectedEdge.condition_json?.label || selectedEdge.condition_json?.note || t("workflow.edgeFormTitle"))
    : selectedNode
      ? describeNode(selectedNode)
      : t("workflow.noWorkflow");

  return (
    <aside className="surface-panel panel-scroll workflow-inspector-panel workflow-inspector-panel-v2">
      <div className="workflow-inspector-head workflow-inspector-head-v2">
        <div>
          <div className="wb-section-eyebrow">{t("workflow.inspectorCapsule")}</div>
          <h3 className="panel-title">{inspectorTitle}</h3>
          <div className="panel-desc">{inspectorDescription}</div>
        </div>
        <Segmented<InspectorTab>
          size="middle"
          options={[
            { label: t("workflow.settingsTab"), value: "settings" },
            { label: t("workflow.lastRunTab"), value: "lastRun" },
          ]}
          value={inspectorTab}
          onChange={(value) => onInspectorTabChange(value as InspectorTab)}
        />
      </div>

      {inspectorTab === "settings" ? (
        <Space direction="vertical" size={18} style={{ width: "100%" }}>
          {selectedEdge && selectedEdgeSourceNode && selectedEdgeTargetNode ? (
            <>
              <div className="wb-section-card">
                <div className="wb-section-head compact">
                  <div>
                    <div className="wb-section-eyebrow">{t("workflow.basicSettings")}</div>
                    <h3 className="panel-title">{t("workflow.edgeFormTitle")}</h3>
                  </div>
                  <span className="pill pill-outline">
                    {selectedEdgeSourceNode.node_name} {"¡ú"} {selectedEdgeTargetNode.node_name}
                  </span>
                </div>
                <WorkflowEdgeConfigForm
                  edge={selectedEdge}
                  sourceNode={selectedEdgeSourceNode}
                  targetNode={selectedEdgeTargetNode}
                  onChange={onReplaceSelectedEdgeConfig}
                />
              </div>

              <div className="wb-section-card">
                <div className="wb-section-head compact">
                  <div>
                    <div className="wb-section-eyebrow">{t("workflow.jsonCapsule")}</div>
                    <h3 className="panel-title">{t("workflow.advancedJsonTitle")}</h3>
                  </div>
                </div>
                <Input.TextArea rows={11} className="mt-2" value={configText} onChange={(event) => onConfigTextChange(event.target.value)} placeholder={t("workflow.configPlaceholder")} />
                <div className="mt-4 flex justify-end">
                  <Button onClick={onApplyConfig}>{t("workflow.applyConfig")}</Button>
                </div>
              </div>
            </>
          ) : selectedNode ? (
            <>
              <div className="wb-section-card">
                <div className="wb-section-head compact">
                  <div>
                    <div className="wb-section-eyebrow">{t("workflow.basicSettings")}</div>
                    <h3 className="panel-title">{t("common.name")}</h3>
                  </div>
                  <span className={`pill ${pillClassForNodeType(selectedNode.node_type as NodeType)}`}>
                    {getNodeLabel(selectedNode.node_type as NodeType)}
                  </span>
                </div>
                <Input className="mt-2" value={selectedNode.node_name} onChange={(event) => onUpdateSelectedNode({ node_name: event.target.value })} />
              </div>

              <div className="wb-section-card">
                <div className="wb-section-head compact">
                  <div>
                    <div className="wb-section-eyebrow">{t("workflow.nextStepCapsule")}</div>
                    <h3 className="panel-title">{t("workflow.nextStepTitle")}</h3>
                  </div>
                </div>
                {selectedRoutes.length ? (
                  <div className="wb-inline-tags">
                    {selectedRoutes.map((route) => (
                      <span key={route.edgeId} className="pill pill-outline">
                        {route.label ? `${route.label} ¡¤ ` : route.branch ? `${getBranchLabel(route.branch)} ¡ú ` : ""}
                        {route.targetNode.node_name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="wb-empty-inline">{t("workflow.noNextStep")}</div>
                )}
              </div>

              <div className="wb-section-card">
                <div className="wb-section-head compact">
                  <div>
                    <div className="wb-section-eyebrow">{t("workflow.settingsTab")}</div>
                    <h3 className="panel-title">{t("workflow.schemaFormTitle")}</h3>
                  </div>
                </div>
                <WorkflowNodeConfigForm
                  node={selectedNode}
                  models={models}
                  tools={tools}
                  knowledgeBases={knowledgeBases}
                  onConfigChange={onReplaceSelectedNodeConfig}
                />
              </div>

              <div className="wb-section-card">
                <div className="wb-section-head compact">
                  <div>
                    <div className="wb-section-eyebrow">{t("workflow.jsonCapsule")}</div>
                    <h3 className="panel-title">{t("workflow.advancedJsonTitle")}</h3>
                  </div>
                </div>
                <Input.TextArea rows={11} className="mt-2" value={configText} onChange={(event) => onConfigTextChange(event.target.value)} placeholder={t("workflow.configPlaceholder")} />
                <div className="mt-4 flex justify-end">
                  <Button onClick={onApplyConfig}>{t("workflow.applyConfig")}</Button>
                </div>
              </div>

              <div className="wb-section-card">
                <div className="wb-section-head compact">
                  <div>
                    <div className="wb-section-eyebrow">{t("workflow.exampleCapsule")}</div>
                    <h3 className="panel-title">{t("workflow.configExample")}</h3>
                  </div>
                </div>
                <pre className="run-result overflow-auto">{configExample(selectedNode.node_type as NodeType)}</pre>
              </div>
            </>
          ) : draft ? (
            <>
              <div className="wb-section-card">
                <div className="wb-section-head compact">
                  <div>
                    <div className="wb-section-eyebrow">{t("workflow.inspectorCapsule")}</div>
                    <h3 className="panel-title">{draft.name}</h3>
                  </div>
                  <span className={`pill ${draft.status === "published" ? "pill-sage" : "pill-purple"}`}>
                    {draft.status === "published" ? t("common.published") : t("common.draft")}
                  </span>
                </div>
                <div className="panel-desc">{draft.description || t("common.noDescription")}</div>
                <div className="wb-inline-tags mt-4">
                  <span className="pill pill-outline">
                    {t("workflow.nodes")}: {draft.nodes.length}
                  </span>
                  <span className="pill pill-outline">
                    {t("workflow.connections")}: {draft.edges.length}
                  </span>
                  <span className="pill pill-outline">
                    {t("workflow.versionLabel")}: {draft.version}
                  </span>
                </div>
              </div>

              <div className="wb-section-card">
                <div className="wb-section-head compact">
                  <div>
                    <div className="wb-section-eyebrow">{t("workflow.publish")}</div>
                    <h3 className="panel-title">{t("workflow.publishedFormTitle")}</h3>
                  </div>
                </div>
                <WorkflowPublishedFormPreview form={publishedForm} />
              </div>
            </>
          ) : (
            <div className="wb-empty-state">
              <Empty description={t("workflow.noWorkflow")} />
            </div>
          )}
        </Space>
      ) : (
        <Space direction="vertical" size={18} style={{ width: "100%" }}>
          <div className="wb-section-card">
            <div className="wb-section-head compact">
              <div>
                <div className="wb-section-eyebrow">{t("workflow.inputCapsule")}</div>
                <h3 className="panel-title">{t("workflow.runInput")}</h3>
              </div>
              <Space>
                {selectedNode ? (
                  <Button loading={nodeRunning} onClick={onRunNode} disabled={!draft}>
                    {t("workflow.run")}
                  </Button>
                ) : null}
                <Button type="primary" loading={running} onClick={onRunWorkflow} disabled={!draft}>
                  {t("workflow.testRun")}
                </Button>
              </Space>
            </div>
            <Input.TextArea rows={7} className="mt-2" value={runInputText} onChange={(event) => onRunInputTextChange(event.target.value)} />
          </div>

          <div className="wb-section-card">
            <div className="wb-section-head compact">
              <div>
                <div className="wb-section-eyebrow">{t("workflow.outputCapsule")}</div>
                <h3 className="panel-title">{selectedNode ? t("workflow.lastRunTab") : t("workflow.runResult")}</h3>
              </div>
              {selectedNode && nodeLastRun ? <span className={`pill ${statusPillClass(nodeLastRun.status)}`}>{nodeLastRun.status}</span> : null}
              {!selectedNode && runResult ? <span className={`pill ${statusPillClass(runResult.status)}`}>{runResult.status}</span> : null}
            </div>
            {selectedNode ? (
              lastRunLoading ? (
                <div className="wb-empty-inline">{t("common.loading")}</div>
              ) : nodeLastRun ? (
                <>
                  <div className="wb-inline-tags mb-4">
                    <span className="pill pill-outline">{nodeLastRun.latency_ms} ms</span>
                    <span className="pill pill-outline">{formatTimestamp(nodeLastRun.started_at)}</span>
                    <span className="pill pill-outline">{nodeLastRun.run_status}</span>
                  </div>
                  <pre className="run-result overflow-auto">{JSON.stringify(nodeLastRun.output_json, null, 2)}</pre>
                </>
              ) : (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("workflow.noRun")} />
              )
            ) : runResult ? (
              <pre className="run-result overflow-auto">{JSON.stringify(runResult.output_json, null, 2)}</pre>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("workflow.runResult")} />
            )}
          </div>

          <div className="wb-section-card">
            <div className="wb-section-head compact">
              <div>
                <div className="wb-section-eyebrow">{t("workflow.traceCapsule")}</div>
                <h3 className="panel-title">{t("workflow.executionTrace")}</h3>
              </div>
            </div>
            <div className="timeline-list">
              {selectedNode && nodeLastRun ? (
                <div className="timeline-item">
                  <div className="flex items-center justify-between gap-3">
                    <Typography.Text strong>{selectedNode.node_name}</Typography.Text>
                    <span className={`pill ${statusPillClass(nodeLastRun.status)}`}>{nodeLastRun.status}</span>
                  </div>
                  <div className="mt-2 text-xs text-[var(--text-soft)]">{nodeLastRun.latency_ms} ms</div>
                  <pre className="run-result mt-3 overflow-auto">{JSON.stringify(nodeLastRun.input_json, null, 2)}</pre>
                </div>
              ) : runResult?.steps?.length ? (
                runResult.steps.map((step) => (
                  <div key={step.id} className="timeline-item">
                    <div className="flex items-center justify-between gap-3">
                      <Typography.Text strong>{step.node_id}</Typography.Text>
                      <span className={`pill ${statusPillClass(step.status)}`}>{step.status}</span>
                    </div>
                    <div className="mt-2 text-xs text-[var(--text-soft)]">{step.latency_ms} ms</div>
                    <pre className="run-result mt-3 overflow-auto">{JSON.stringify(step.output_json, null, 2)}</pre>
                  </div>
                ))
              ) : (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("workflow.noRun")} />
              )}
            </div>
          </div>
        </Space>
      )}
    </aside>
  );
}


