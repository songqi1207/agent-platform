import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  type Connection,
  type DefaultEdgeOptions,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  type NodeTypes,
  type ReactFlowInstance,
} from "@xyflow/react";
import type { DragEventHandler } from "react";

import { useI18n } from "../../i18n";
import type { WorkflowCanvasNodeData } from "./WorkflowCanvasNode";

type FlowNode = Node<WorkflowCanvasNodeData, "workflowNode">;
type FlowEdge = Edge<{ condition_json?: Record<string, unknown> }>;

interface WorkflowCanvasProps {
  nodes: FlowNode[];
  edges: FlowEdge[];
  nodeTypes: NodeTypes;
  defaultEdgeOptions: DefaultEdgeOptions;
  onInit: (instance: ReactFlowInstance<FlowNode, FlowEdge>) => void;
  onNodesChange: (changes: NodeChange<FlowNode>[]) => void;
  onEdgesChange: (changes: EdgeChange<FlowEdge>[]) => void;
  onConnect: (connection: Connection) => void;
  onNodeSelect: (nodeId: string) => void;
  onEdgeSelect: (edgeId: string) => void;
  onPaneClick: () => void;
  onDragOver: DragEventHandler<HTMLDivElement>;
  onDrop: DragEventHandler<HTMLDivElement>;
  minimapNodeColor: (node: FlowNode) => string;
}

export function WorkflowCanvas({
  nodes,
  edges,
  nodeTypes,
  defaultEdgeOptions,
  onInit,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onNodeSelect,
  onEdgeSelect,
  onPaneClick,
  onDragOver,
  onDrop,
  minimapNodeColor,
}: WorkflowCanvasProps) {
  const { t } = useI18n();

  return (
    <div className="workflow-stage-canvas">
      <div className="workflow-scroll-chip">{t("workflow.scrollSelected")}</div>
      <div className="workflow-flow-shell" onDragOver={onDragOver} onDrop={onDrop}>
        <ReactFlow<FlowNode, FlowEdge>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onInit={onInit}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={(_, node) => onNodeSelect(node.id)}
          onEdgeClick={(_, edge) => onEdgeSelect(edge.id)}
          onPaneClick={onPaneClick}
          fitView
          proOptions={{ hideAttribution: true }}
          defaultEdgeOptions={defaultEdgeOptions}
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="rgba(154,145,136,0.22)" />
          <Controls position="bottom-right" showInteractive={false} />
          <MiniMap pannable zoomable position="bottom-left" nodeColor={minimapNodeColor} maskColor="rgba(246,243,238,0.68)" />
        </ReactFlow>
        {!nodes.length ? (
          <div className="workflow-flow-empty">
            <div>
              <div className="panel-title">{t("workflow.emptyGraph")}</div>
              <div className="panel-desc mt-2">{t("workflow.dragHint")}</div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
