import {
  ApiOutlined,
  CodeOutlined,
  DeploymentUnitOutlined,
  NodeIndexOutlined,
  PlayCircleOutlined,
  RetweetOutlined,
  RobotOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

type NodeTone = "sage" | "blue" | "coffee" | "purple";

export interface WorkflowCanvasNodeData extends Record<string, unknown> {
  kind: string;
  title: string;
  subtitle: string;
  nodeType: string;
  tone: NodeTone;
}

export type WorkflowCanvasNodeType = Node<WorkflowCanvasNodeData, "workflowNode">;

function toneClass(tone: NodeTone) {
  return tone === "sage"
    ? "pill-sage"
    : tone === "blue"
      ? "pill-blue"
      : tone === "coffee"
        ? "pill-coffee"
        : "pill-purple";
}

function nodeIcon(kind: string) {
  if (kind === "llm") return <RobotOutlined />;
  if (kind === "retrieval") return <SearchOutlined />;
  if (kind === "tool") return <ApiOutlined />;
  if (kind === "if_else") return <DeploymentUnitOutlined />;
  if (kind === "parallel") return <DeploymentUnitOutlined />;
  if (kind === "join") return <NodeIndexOutlined />;
  if (kind === "loop") return <RetweetOutlined />;
  if (kind === "code") return <CodeOutlined />;
  if (kind === "end") return <DeploymentUnitOutlined />;
  return <PlayCircleOutlined />;
}

export function WorkflowCanvasNode({ data, selected }: NodeProps<WorkflowCanvasNodeType>) {
  const showTarget = data.kind !== "start";
  const showSource = data.kind !== "end";

  return (
    <div className={`flow-node-card ${selected ? "selected" : ""}`}>
      {showTarget ? <Handle type="target" position={Position.Left} className="flow-node-handle" /> : null}
      <div className="flow-node-top">
        <span className="flow-node-kind-icon">{nodeIcon(data.kind)}</span>
        <span className={`pill ${toneClass(data.tone)}`}>{data.nodeType}</span>
      </div>
      <div className="flow-node-title">{data.title}</div>
      <div className="flow-node-subtitle">{data.subtitle}</div>
      {data.kind === "if_else" ? (
        <>
          <span className="flow-node-branch-label flow-node-branch-true">T</span>
          <Handle type="source" id="true" position={Position.Right} className="flow-node-handle flow-node-handle-branch" style={{ top: "42%" }} />
          <span className="flow-node-branch-label flow-node-branch-false">F</span>
          <Handle type="source" id="false" position={Position.Right} className="flow-node-handle flow-node-handle-branch" style={{ top: "72%" }} />
        </>
      ) : showSource ? (
        <Handle type="source" position={Position.Right} className="flow-node-handle" />
      ) : null}
    </div>
  );
}
