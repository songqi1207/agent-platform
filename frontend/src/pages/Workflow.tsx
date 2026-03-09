import { ShareAltOutlined } from "@ant-design/icons";
import {
  MarkerType,
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Form, Input, Modal, message } from "antd";
import axios from "axios";
import { type DragEvent, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { listKnowledgeBases, type KnowledgeBaseItem } from "../api/knowledge";
import { listModelCatalog } from "../api/modelProvider";
import { listTools, type ToolItem } from "../api/tool";
import {
  createWorkflow,
  getPublishedWorkflowForm,
  getWorkflow,
  getWorkflowNodeLastRun,
  listWorkflows,
  publishWorkflow,
  runWorkflowNode,
  runWorkflow,
  saveWorkflowGraph,
} from "../api/workflow";
import { WorkflowCanvas } from "../components/workflow/WorkflowCanvas";
import { WorkflowCanvasNode, type WorkflowCanvasNodeData } from "../components/workflow/WorkflowCanvasNode";
import { WorkflowEditorHeader } from "../components/workflow/WorkflowEditorHeader";
import { WorkflowInspector } from "../components/workflow/WorkflowInspector";
import { WorkflowEditorSidebar } from "../components/workflow/WorkflowEditorSidebar";
import { WorkflowNodeLibrary, type WorkflowLibraryDragPayload } from "../components/workflow/WorkflowNodeLibrary";
import { useI18n } from "../i18n";
import type { ModelCatalogItem } from "../types/modelProvider";
import type {
  PublishedWorkflowFormItem,
  WorkflowEdgeItem,
  WorkflowItem,
  WorkflowNodeItem,
  WorkflowNodeLastRunItem,
  WorkflowRunItem,
} from "../types/workflow";

type NodeType = "start" | "llm" | "retrieval" | "tool" | "if_else" | "parallel" | "join" | "loop" | "code" | "end";
type InspectorTab = "settings" | "lastRun";
type PaletteTab = "nodes" | "tools";
type FlowNode = Node<WorkflowCanvasNodeData, "workflowNode">;
type FlowEdge = Edge<{ condition_json?: Record<string, unknown> }>;

interface CreateWorkflowValues {
  name: string;
  description: string;
}

interface SelectedRouteItem {
  edgeId: string;
  branch: string;
  label: string;
  targetNode: WorkflowNodeItem;
}

const DND_MIME = "application/mini-agent-node";
const nodeTypes = { workflowNode: WorkflowCanvasNode };
const palette: Array<{ type: NodeType; tone: "sage" | "blue" | "coffee" | "purple" }> = [
  { type: "start", tone: "sage" },
  { type: "llm", tone: "purple" },
  { type: "retrieval", tone: "blue" },
  { type: "tool", tone: "coffee" },
  { type: "if_else", tone: "blue" },
  { type: "parallel", tone: "purple" },
  { type: "join", tone: "sage" },
  { type: "loop", tone: "purple" },
  { type: "code", tone: "coffee" },
  { type: "end", tone: "sage" },
];

const defaultEdgeOptions = {
  type: "smoothstep",
  markerEnd: {
    type: MarkerType.ArrowClosed,
    color: "#8fa3b8",
  },
  style: {
    stroke: "#8fa3b8",
    strokeWidth: 1.6,
  },
};

function toneForNodeType(type: NodeType): "sage" | "blue" | "coffee" | "purple" {
  if (type === "retrieval" || type === "if_else") return "blue";
  if (type === "tool" || type === "code") return "coffee";
  if (type === "llm" || type === "parallel" || type === "loop") return "purple";
  return "sage";
}

function pillClassForNodeType(type: NodeType) {
  if (type === "retrieval" || type === "if_else") return "pill-blue";
  if (type === "tool" || type === "code") return "pill-coffee";
  if (type === "llm" || type === "parallel" || type === "loop") return "pill-purple";
  return "pill-sage";
}

function defaultConfig(type: NodeType): Record<string, unknown> {
  if (type === "llm") {
    return {
      model_name: "mock-gpt",
      temperature: 0.3,
      system_prompt: "You are a helpful AI workflow assistant.",
      prompt: "{{input.message}}",
    };
  }
  if (type === "retrieval") {
    return {
      query: "{{input.message}}",
      knowledge_base_ids: [],
      top_k: 3,
    };
  }
  if (type === "tool") {
    return {
      tool_name: "time_tool",
      args: {},
    };
  }
  if (type === "if_else") {
    return {
      left: "{{input.message}}",
      operator: "contains",
      right: "urgent",
      compare_as: "string",
      case_sensitive: false,
    };
  }
  if (type === "parallel") {
    return {
      mode: "fan_out",
      concurrency_limit: 0,
      continue_on_error: false,
    };
  }
  if (type === "join") {
    return {
      mode: "object",
    };
  }
  if (type === "loop") {
    return {
      items: "{{nodes.retrieval.items}}",
      item_alias: "item",
      template: "{{loop.item}}",
      max_iterations: 0,
      result_mode: "list",
    };
  }
  if (type === "code") {
    return {
      language: "python",
      code: "result = incoming",
    };
  }
  if (type === "end") {
    return {
      output: "{{nodes}}",
    };
  }
  return {};
}

function configExample(type: NodeType) {
  return JSON.stringify(defaultConfig(type), null, 2);
}

function createWorkflowNode(
  type: NodeType,
  index: number,
  label: string,
  position?: { x: number; y: number },
  configOverride?: Record<string, unknown>
): WorkflowNodeItem {
  const id = globalThis.crypto?.randomUUID?.() ?? `${type}-${Date.now()}-${index}`;
  return {
    id,
    node_type: type,
    node_name: `${label} ${index + 1}`,
    position_x: Math.round(position?.x ?? (120 + index * 240)),
    position_y: Math.round(position?.y ?? (type === "retrieval" ? 220 : 140)),
    config_json: configOverride ?? defaultConfig(type),
  };
}

function createStarterGraph(getNodeLabel: (type: NodeType) => string) {
  const start = createWorkflowNode("start", 0, getNodeLabel("start"), { x: 120, y: 180 });
  const llm = createWorkflowNode("llm", 1, getNodeLabel("llm"), { x: 420, y: 180 });
  const end = createWorkflowNode("end", 2, getNodeLabel("end"), { x: 720, y: 180 });

  const edges: WorkflowEdgeItem[] = [
    {
      id: globalThis.crypto?.randomUUID?.() ?? `${start.id}-${llm.id}`,
      source_node_id: start.id,
      target_node_id: llm.id,
      source_handle: "",
      target_handle: "",
      condition_json: {},
    },
    {
      id: globalThis.crypto?.randomUUID?.() ?? `${llm.id}-${end.id}`,
      source_node_id: llm.id,
      target_node_id: end.id,
      source_handle: "",
      target_handle: "",
      condition_json: {},
    },
  ];

  return { nodes: [start, llm, end], edges };
}

function toFlowEdge(item: WorkflowEdgeItem): FlowEdge {
  return {
    id: item.id,
    source: item.source_node_id,
    target: item.target_node_id,
    sourceHandle: item.source_handle || undefined,
    targetHandle: item.target_handle || undefined,
    data: { condition_json: item.condition_json ?? {} },
    ...defaultEdgeOptions,
  };
}

function edgeBranchKey(sourceHandle?: string, conditionJson?: Record<string, unknown>) {
  const handle = String(sourceHandle ?? "").trim().toLowerCase();
  if (handle) return handle;
  return String(conditionJson?.branch ?? "").trim().toLowerCase();
}

function formatTimestamp(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

export function WorkflowPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { t } = useI18n();
  const getNodeLabel = (type: NodeType) => t(`workflow.nodeTypes.${type}`);
  const getBranchLabel = (branch: string) => {
    if (branch === "true") return t("workflow.branchTrue");
    if (branch === "false") return t("workflow.branchFalse");
    return t("workflow.branchDefault");
  };
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [draft, setDraft] = useState<WorkflowItem | null>(null);
  const [flowNodes, setFlowNodes] = useState<FlowNode[]>([]);
  const [flowEdges, setFlowEdges] = useState<FlowEdge[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string>();
  const [selectedEdgeId, setSelectedEdgeId] = useState<string>();
  const [runResult, setRunResult] = useState<WorkflowRunItem | null>(null);
  const [nodeLastRun, setNodeLastRun] = useState<WorkflowNodeLastRunItem | null>(null);
  const [publishedForm, setPublishedForm] = useState<PublishedWorkflowFormItem | null>(null);
  const [runInputText, setRunInputText] = useState('{\n  "message": "What time is it now?"\n}');
  const [availableModels, setAvailableModels] = useState<ModelCatalogItem[]>([]);
  const [availableTools, setAvailableTools] = useState<ToolItem[]>([]);
  const [availableKnowledgeBases, setAvailableKnowledgeBases] = useState<KnowledgeBaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [running, setRunning] = useState(false);
  const [nodeRunning, setNodeRunning] = useState(false);
  const [lastRunLoading, setLastRunLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [configText, setConfigText] = useState("{}");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("settings");
  const [paletteTab, setPaletteTab] = useState<PaletteTab>("nodes");
  const [paletteSearch, setPaletteSearch] = useState("");
  const [reactFlowInstance, setReactFlowInstance] = useState<ReactFlowInstance<FlowNode, FlowEdge> | null>(null);
  const [shouldFitView, setShouldFitView] = useState(false);
  const [createForm] = Form.useForm<CreateWorkflowValues>();

  const getErrorMessage = (error: unknown, fallback: string) => {
    const detail = axios.isAxiosError(error) ? error.response?.data?.detail : null;
    return typeof detail === "string" ? detail : fallback;
  };

  const edgeStyleForBranch = (branch: string) => {
    if (branch === "true") {
      return {
        label: getBranchLabel("true"),
        labelStyle: { fill: "#526451", fontWeight: 700, fontSize: 11 },
        style: { stroke: "#7c8c7a", strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#7c8c7a" },
      };
    }
    if (branch === "false") {
      return {
        label: getBranchLabel("false"),
        labelStyle: { fill: "#9c7671", fontWeight: 700, fontSize: 11 },
        style: { stroke: "#c6b7b2", strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#c6b7b2" },
      };
    }
    return {
      label: undefined,
      labelStyle: undefined,
      style: defaultEdgeOptions.style,
      markerEnd: defaultEdgeOptions.markerEnd,
    };
  };

  const buildFlowEdge = (item: WorkflowEdgeItem): FlowEdge => {
    const branch = edgeBranchKey(item.source_handle, item.condition_json);
    const routeLabel = String(item.condition_json?.label ?? "").trim();
    const edgeStyle = edgeStyleForBranch(branch);
    return {
      ...toFlowEdge(item),
      ...edgeStyle,
      label: routeLabel || edgeStyle.label,
    };
  };

  const describeNode = (item: WorkflowNodeItem) => {
    const nodeType = item.node_type as NodeType;
    const config = item.config_json ?? {};
    if (nodeType === "llm") return String(config.model_name || "mock-gpt");
    if (nodeType === "retrieval") return `Top K ${Number(config.top_k ?? 3)} ¡¤ ${String(config.query || "{{input.message}}")}`;
    if (nodeType === "tool") return String(config.tool_name || "time_tool");
    if (nodeType === "if_else") return `${String(config.left || "{{input.message}}")} ${String(config.operator || "contains")} ${String(config.right || "")}`.trim();
    if (nodeType === "parallel") return t("workflow.parallelSummary");
    if (nodeType === "join") return String(config.mode || "object");
    if (nodeType === "loop") return `${String(config.item_alias || "item")} x ${String(config.max_iterations || "auto")}`;
    if (nodeType === "code") return String(config.language || "python");
    if (nodeType === "end") return String(config.output || "Return workflow result");
    return t("workflow.startSummary");
  };

  const buildFlowNode = (item: WorkflowNodeItem): FlowNode => {
    const nodeType = item.node_type as NodeType;
    return {
      id: item.id,
      type: "workflowNode",
      position: { x: item.position_x, y: item.position_y },
      draggable: true,
      data: {
        kind: nodeType,
        title: item.node_name,
        subtitle: describeNode(item),
        nodeType: getNodeLabel(nodeType),
        tone: toneForNodeType(nodeType),
      },
    };
  };

  const buildWorkflowNodes = (nodes: FlowNode[], current: WorkflowItem | null) => {
    return nodes.map((node) => {
      const existing = current?.nodes.find((item) => item.id === node.id);
      const nodeType = node.data.kind as NodeType;
      return {
        id: node.id,
        node_type: nodeType,
        node_name: node.data.title,
        position_x: Math.round(node.position.x),
        position_y: Math.round(node.position.y),
        config_json: existing?.config_json ?? defaultConfig(nodeType),
      } satisfies WorkflowNodeItem;
    });
  };

  const buildWorkflowEdges = (edges: FlowEdge[], current: WorkflowItem | null) => {
    return edges.map((edge) => {
      const existing = current?.edges.find((item) => item.id === edge.id);
      return {
        id: edge.id,
        source_node_id: edge.source,
        target_node_id: edge.target,
        source_handle: edge.sourceHandle ?? "",
        target_handle: edge.targetHandle ?? "",
        condition_json: existing?.condition_json ?? edge.data?.condition_json ?? {},
      } satisfies WorkflowEdgeItem;
    });
  };

  const syncGraph = (nextNodes: FlowNode[], nextEdges: FlowEdge[]) => {
    setFlowNodes(nextNodes);
    setFlowEdges(nextEdges);
    setDraft((current) => {
      if (!current) return current;
      return {
        ...current,
        nodes: buildWorkflowNodes(nextNodes, current),
        edges: buildWorkflowEdges(nextEdges, current),
      };
    });
  };

  const selectedDraftNode = useMemo(
    () => draft?.nodes.find((item) => item.id === selectedNodeId) ?? null,
    [draft?.nodes, selectedNodeId]
  );
  const selectedDraftEdge = useMemo(
    () => draft?.edges.find((item) => item.id === selectedEdgeId) ?? null,
    [draft?.edges, selectedEdgeId]
  );
  const selectedEdgeSourceNode = useMemo(
    () => (selectedDraftEdge ? draft?.nodes.find((item) => item.id === selectedDraftEdge.source_node_id) ?? null : null),
    [draft?.nodes, selectedDraftEdge]
  );
  const selectedEdgeTargetNode = useMemo(
    () => (selectedDraftEdge ? draft?.nodes.find((item) => item.id === selectedDraftEdge.target_node_id) ?? null : null),
    [draft?.nodes, selectedDraftEdge]
  );
  const selectedRoutes = useMemo<SelectedRouteItem[]>(() => {
    if (!draft || !selectedDraftNode) return [];
    return draft.edges
      .filter((edge) => edge.source_node_id === selectedDraftNode.id)
      .map((edge) => {
        const targetNode = draft.nodes.find((node) => node.id === edge.target_node_id);
        if (!targetNode) return null;
        return {
          edgeId: edge.id,
          branch: edgeBranchKey(edge.source_handle, edge.condition_json),
          label: String(edge.condition_json?.label ?? ""),
          targetNode,
        } satisfies SelectedRouteItem;
      })
      .filter((item): item is SelectedRouteItem => item !== null);
  }, [draft, selectedDraftNode]);
  const filteredNodePalette = useMemo(() => {
    const keyword = paletteSearch.trim().toLowerCase();
    return palette.filter((item) => {
      if (!keyword) return true;
      return getNodeLabel(item.type).toLowerCase().includes(keyword) || item.type.includes(keyword);
    });
  }, [paletteSearch, t]);

  const filteredToolPalette = useMemo(() => {
    const keyword = paletteSearch.trim().toLowerCase();
    return availableTools.filter((item) => {
      if (!item.enabled) return false;
      if (!keyword) return true;
      return item.name.toLowerCase().includes(keyword) || item.description.toLowerCase().includes(keyword);
    });
  }, [availableTools, paletteSearch]);

  const loadWorkflows = async () => {
    const rows = await listWorkflows();
    setWorkflows(rows);
    return rows;
  };

  const loadModels = async () => {
    try {
      setAvailableModels(await listModelCatalog("llm"));
    } catch {
      setAvailableModels([]);
    }
  };

  const loadTools = async () => {
    try {
      setAvailableTools(await listTools());
    } catch {
      setAvailableTools([]);
    }
  };

  const loadKnowledge = async () => {
    try {
      setAvailableKnowledgeBases(await listKnowledgeBases());
    } catch {
      setAvailableKnowledgeBases([]);
    }
  };

  const loadWorkflowDetail = async (workflowId: string) => {
    const item = await getWorkflow(workflowId);
    setDraft(item);
    setFlowNodes(item.nodes.map(buildFlowNode));
    setFlowEdges(item.edges.map(buildFlowEdge));
    setSelectedNodeId(item.nodes[0]?.id);
    setSelectedEdgeId(undefined);
    setNodeLastRun(null);
    setShouldFitView(true);
    return item;
  };

  const loadPublishedForm = async (workflowId: string) => {
    try {
      setPublishedForm(await getPublishedWorkflowForm(workflowId));
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        setPublishedForm(null);
        return null;
      }
      throw error;
    }
    return null;
  };

  const refresh = async () => {
    setLoading(true);
    try {
      const rows = await loadWorkflows();
      const targetId = id || rows[0]?.id;
      if (targetId) {
        const item = await loadWorkflowDetail(targetId);
        await loadPublishedForm(targetId);
        if (!id && item.id) navigate(`/studio/workflow/${item.id}`, { replace: true });
      } else {
        setDraft(null);
        setPublishedForm(null);
        setFlowNodes([]);
        setFlowEdges([]);
        setSelectedNodeId(undefined);
        setSelectedEdgeId(undefined);
        setNodeLastRun(null);
      }
    } catch (error) {
      message.error(getErrorMessage(error, t("common.loadFailed")));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [id]);

  useEffect(() => {
    void Promise.all([loadModels(), loadTools(), loadKnowledge()]);
  }, []);

  useEffect(() => {
    if (selectedDraftEdge) {
      setConfigText(JSON.stringify(selectedDraftEdge.condition_json ?? {}, null, 2));
      return;
    }
    setConfigText(selectedDraftNode ? JSON.stringify(selectedDraftNode.config_json ?? {}, null, 2) : "{}");
  }, [selectedDraftNode, selectedDraftEdge]);

  useEffect(() => {
    if (!draft) return;
    setFlowNodes(draft.nodes.map((node) => ({ ...buildFlowNode(node), selected: node.id === selectedNodeId })));
  }, [draft, selectedNodeId, t]);

  useEffect(() => {
    if (!draft) return;
    setFlowEdges(draft.edges.map((edge) => ({ ...buildFlowEdge(edge), selected: edge.id === selectedEdgeId })));
  }, [draft, selectedEdgeId, t]);

  useEffect(() => {
    if (!shouldFitView || !reactFlowInstance || !flowNodes.length) return;
    const timer = setTimeout(() => {
      reactFlowInstance.fitView({ padding: 0.18, duration: 260 });
      setShouldFitView(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [reactFlowInstance, flowNodes.length, shouldFitView]);

  useEffect(() => {
    if (!draft?.id || !selectedDraftNode) {
      setNodeLastRun(null);
      return;
    }
    let cancelled = false;
    setLastRunLoading(true);
    void getWorkflowNodeLastRun(draft.id, selectedDraftNode.id)
      .then((result) => {
        if (!cancelled) {
          setNodeLastRun(result);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNodeLastRun(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLastRunLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [draft?.id, selectedDraftNode?.id]);

  const onCreateWorkflow = async () => {
    try {
      const values = await createForm.validateFields();
      setCreating(true);
      const created = await createWorkflow(values);
      message.success(t("common.createSuccess"));
      setCreateOpen(false);
      createForm.resetFields();
      navigate(`/studio/workflow/${created.id}`);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        message.error(getErrorMessage(error, t("common.saveFailed")));
      }
    } finally {
      setCreating(false);
    }
  };

  const onAddNode = (
    type: NodeType,
    position?: { x: number; y: number },
    configOverride?: Record<string, unknown>,
    labelOverride?: string
  ) => {
    if (!draft) return;
    if (type === "start" && draft.nodes.some((node) => node.node_type === "start")) {
      message.info(t("workflow.singleStartOnly"));
      return;
    }
    if (type === "end" && draft.nodes.some((node) => node.node_type === "end")) {
      message.info(t("workflow.singleEndOnly"));
      return;
    }
    const nextDraftNode = createWorkflowNode(type, flowNodes.length, labelOverride ?? getNodeLabel(type), position, configOverride);
    syncGraph([...flowNodes, buildFlowNode(nextDraftNode)], flowEdges);
    setSelectedNodeId(nextDraftNode.id);
    setSelectedEdgeId(undefined);
    setInspectorTab("settings");
  };

  const onAddToolPreset = (tool: ToolItem) => {
    onAddNode("tool", undefined, { tool_name: tool.name, args: {} }, tool.name);
  };

  const onDeleteSelection = () => {
    if (selectedEdgeId) {
      const nextEdges = flowEdges.filter((edge) => edge.id !== selectedEdgeId);
      syncGraph(flowNodes, nextEdges);
      setSelectedEdgeId(undefined);
      return;
    }
    if (!selectedNodeId) return;
    const nextNodes = flowNodes.filter((node) => node.id !== selectedNodeId);
    const nextEdges = flowEdges.filter((edge) => edge.source !== selectedNodeId && edge.target !== selectedNodeId);
    syncGraph(nextNodes, nextEdges);
    setSelectedNodeId(nextNodes[0]?.id);
  };

  const onConnectSequentially = () => {
    if (draft?.nodes.some((node) => ["if_else", "parallel"].includes(node.node_type))) {
      message.info(t("workflow.connectLinearOnly"));
      return;
    }
    const sortedNodes = [...flowNodes].sort((a, b) => (a.position.x !== b.position.x ? a.position.x - b.position.x : a.position.y - b.position.y));
    const nextEdges = sortedNodes.slice(0, -1).map((node, index) => ({
      id: globalThis.crypto?.randomUUID?.() ?? `${node.id}-${sortedNodes[index + 1].id}`,
      source: node.id,
      target: sortedNodes[index + 1].id,
      sourceHandle: undefined,
      targetHandle: undefined,
      data: { condition_json: {} },
      ...defaultEdgeOptions,
    })) as FlowEdge[];
    syncGraph(flowNodes, nextEdges);
  };

  const onSaveGraph = async () => {
    if (!draft) return false;
    setSaving(true);
    try {
      const workflowNodes = buildWorkflowNodes(flowNodes, draft);
      const workflowEdges = buildWorkflowEdges(flowEdges, draft);
      await saveWorkflowGraph(draft.id, { nodes: workflowNodes, edges: workflowEdges });
      setDraft((current) => (current ? { ...current, nodes: workflowNodes, edges: workflowEdges } : current));
      message.success(t("workflow.graphSaved"));
      await refresh();
      return true;
    } catch (error) {
      message.error(getErrorMessage(error, t("common.saveFailed")));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const onPublish = async () => {
    if (!draft) return;
    setPublishing(true);
    try {
      const saved = await onSaveGraph();
      if (!saved) return;
      await publishWorkflow(draft.id);
      message.success(t("workflow.publishDone"));
      await refresh();
    } catch (error) {
      message.error(getErrorMessage(error, t("common.saveFailed")));
    } finally {
      setPublishing(false);
    }
  };

  const parseRunInput = () => JSON.parse(runInputText || "{}") as Record<string, unknown>;

  const onRun = async () => {
    if (!draft) return;
    setRunning(true);
    try {
      const result = await runWorkflow(draft.id, { input_json: parseRunInput() });
      setRunResult(result);
      if (selectedDraftNode) {
        const latest = await getWorkflowNodeLastRun(draft.id, selectedDraftNode.id);
        setNodeLastRun(latest);
      }
      setInspectorTab("lastRun");
      message.success(t("workflow.runDone"));
    } catch (error) {
      message.error(getErrorMessage(error, t("common.loadFailed")));
    } finally {
      setRunning(false);
    }
  };

  const onRunSelectedNode = async () => {
    if (!draft || !selectedDraftNode) return;
    setNodeRunning(true);
    try {
      const result = await runWorkflowNode(draft.id, selectedDraftNode.id, { input_json: parseRunInput() });
      setRunResult(result);
      const latest = await getWorkflowNodeLastRun(draft.id, selectedDraftNode.id);
      setNodeLastRun(latest);
      setInspectorTab("lastRun");
      message.success(t("workflow.runDone"));
    } catch (error) {
      message.error(getErrorMessage(error, t("common.loadFailed")));
    } finally {
      setNodeRunning(false);
    }
  };

  const onUpdateSelectedNode = (patch: Partial<WorkflowNodeItem>) => {
    if (!draft || !selectedDraftNode) return;
    const nextDraftNodes = draft.nodes.map((node) => (node.id === selectedDraftNode.id ? { ...node, ...patch } : node));
    const changedNode = nextDraftNodes.find((node) => node.id === selectedDraftNode.id);
    if (!changedNode) return;
    const nextFlowNodes = flowNodes.map((node) =>
      node.id === selectedDraftNode.id
        ? {
            ...node,
            position: { x: patch.position_x ?? node.position.x, y: patch.position_y ?? node.position.y },
            data: buildFlowNode(changedNode).data,
          }
        : node
    );
    setDraft({ ...draft, nodes: nextDraftNodes });
    setFlowNodes(nextFlowNodes);
  };

  const onReplaceSelectedNodeConfig = (nextConfig: Record<string, unknown>) => {
    if (!draft || !selectedDraftNode) return;
    const nextDraftNodes = draft.nodes.map((node) =>
      node.id === selectedDraftNode.id ? { ...node, config_json: nextConfig } : node
    );
    const changedNode = nextDraftNodes.find((node) => node.id === selectedDraftNode.id);
    const nextFlowNodes = flowNodes.map((node) =>
      node.id === selectedDraftNode.id && changedNode ? { ...node, data: buildFlowNode(changedNode).data } : node
    );
    setDraft({ ...draft, nodes: nextDraftNodes });
    setFlowNodes(nextFlowNodes);
    setConfigText(JSON.stringify(nextConfig ?? {}, null, 2));
  };

  const onReplaceSelectedEdgeConfig = (nextCondition: Record<string, unknown>, nextSourceHandle?: string) => {
    if (!draft || !selectedDraftEdge) return;
    const branchHandle = String(nextSourceHandle ?? nextCondition.branch ?? selectedDraftEdge.source_handle ?? "");
    const nextDraftEdges = draft.edges.map((edge) =>
      edge.id === selectedDraftEdge.id
        ? {
            ...edge,
            source_handle: branchHandle,
            condition_json: nextCondition,
          }
        : edge
    );
    const changedEdge = nextDraftEdges.find((edge) => edge.id === selectedDraftEdge.id);
    const nextFlowEdges = flowEdges.map((edge) =>
      edge.id === selectedDraftEdge.id && changedEdge ? buildFlowEdge(changedEdge) : edge
    );
    setDraft({ ...draft, edges: nextDraftEdges });
    setFlowEdges(nextFlowEdges);
    setConfigText(JSON.stringify(nextCondition ?? {}, null, 2));
  };

  const onApplyConfig = () => {
    if (!draft) return;
    try {
      const parsed = JSON.parse(configText || "{}");
      if (selectedDraftEdge) {
        onReplaceSelectedEdgeConfig(parsed);
      } else if (selectedDraftNode) {
        const nextDraftNodes = draft.nodes.map((node) => (node.id === selectedDraftNode.id ? { ...node, config_json: parsed } : node));
        const changedNode = nextDraftNodes.find((node) => node.id === selectedDraftNode.id);
        const nextFlowNodes = flowNodes.map((node) =>
          node.id === selectedDraftNode.id && changedNode ? { ...node, data: buildFlowNode(changedNode).data } : node
        );
        setDraft({ ...draft, nodes: nextDraftNodes });
        setFlowNodes(nextFlowNodes);
      } else {
        return;
      }
      message.success(t("common.saveSuccess"));
    } catch {
      message.error(t("common.saveFailed"));
    }
  };

  const onNodesChange = (changes: NodeChange<FlowNode>[]) => {
    syncGraph(applyNodeChanges(changes, flowNodes), flowEdges);
  };

  const onEdgesChange = (changes: EdgeChange<FlowEdge>[]) => {
    syncGraph(flowNodes, applyEdgeChanges(changes, flowEdges));
  };

  const onConnect = (connection: Connection) => {
    if (!connection.source || !connection.target) return;
    if (connection.source === connection.target) {
      message.info(t("workflow.invalidConnection"));
      return;
    }

    const sourceNode = draft?.nodes.find((item) => item.id === connection.source);
    const targetNode = draft?.nodes.find((item) => item.id === connection.target);
    if (!sourceNode || !targetNode) return;
    if (sourceNode.node_type === "end" || targetNode.node_type === "start") {
      message.info(t("workflow.invalidConnection"));
      return;
    }

    const duplicate = flowEdges.some(
      (edge) =>
        edge.source === connection.source &&
        edge.target === connection.target &&
        (edge.sourceHandle ?? "") === (connection.sourceHandle ?? "") &&
        (edge.targetHandle ?? "") === (connection.targetHandle ?? "")
    );
    if (duplicate) {
      message.info(t("workflow.duplicateConnection"));
      return;
    }

    const branch = edgeBranchKey(connection.sourceHandle, undefined);
    const conditionJson = branch ? { branch } : {};
    const nextEdges = addEdge(
      {
        ...connection,
        id: globalThis.crypto?.randomUUID?.() ?? `${connection.source}-${connection.target}-${Date.now()}`,
        data: { condition_json: conditionJson },
        ...defaultEdgeOptions,
        ...edgeStyleForBranch(branch),
      },
      flowEdges
    ) as FlowEdge[];
    syncGraph(flowNodes, nextEdges);
  };

  const onPaletteDragStart = (event: DragEvent<HTMLButtonElement>, payload: WorkflowLibraryDragPayload) => {
    event.dataTransfer.setData(DND_MIME, JSON.stringify(payload));
    event.dataTransfer.effectAllowed = "move";
  };

  const onFlowDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  };

  const onFlowDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!draft || !reactFlowInstance) return;
    const raw = event.dataTransfer.getData(DND_MIME);
    if (!raw) return;
    try {
      const payload = JSON.parse(raw) as WorkflowLibraryDragPayload;
      if (!payload.type) return;
      onAddNode(
        payload.type,
        reactFlowInstance.screenToFlowPosition({ x: event.clientX, y: event.clientY }),
        payload.configOverride,
        payload.label
      );
    } catch {
      return;
    }
  };

  const minimapNodeColor = (node: FlowNode) => {
    if (node.data.tone === "blue") return "#8fa3b8";
    if (node.data.tone === "coffee") return "#b7a89a";
    if (node.data.tone === "purple") return "#a59cad";
    return "#7c8c7a";
  };

  return (
    <div className="workspace-page workflow-page-shell">
      <div className="workflow-editor-page">
        <WorkflowEditorHeader
          workflow={draft}
          workflows={workflows}
          loading={loading}
          saving={saving}
          running={running}
          publishing={publishing}
          onBack={() => navigate("/studio")}
          onSwitchWorkflow={(workflowId) => navigate(`/studio/workflow/${workflowId}`)}
          onCreateWorkflow={() => setCreateOpen(true)}
          onRefresh={() => void refresh()}
          onSaveGraph={() => void onSaveGraph()}
          onTestRun={onRun}
          onPublish={onPublish}
          formatTimestamp={formatTimestamp}
        />

        <div className="workflow-editor-body">
          <WorkflowEditorSidebar workflow={draft} />

          <div className="workflow-editor-shell">
            <div className="workflow-editor-dock">
              <button
                type="button"
                className="workflow-dock-button"
                onClick={onConnectSequentially}
                disabled={flowNodes.length < 2}
                title={t("workflow.connectSequentially")}
              >
                <ShareAltOutlined />
              </button>
              <button
                type="button"
                className="workflow-dock-button"
                onClick={onDeleteSelection}
                disabled={!selectedNodeId && !selectedEdgeId}
                title={t("workflow.deleteNode")}
              >
                <span>¡Á</span>
              </button>
              <button
                type="button"
                className="workflow-dock-button"
                onClick={() => reactFlowInstance?.fitView({ padding: 0.18, duration: 260 })}
                disabled={!flowNodes.length}
                title={t("workflow.scrollSelected")}
              >
                <span>¡ò</span>
              </button>
            </div>

            <WorkflowNodeLibrary
              paletteTab={paletteTab}
              paletteSearch={paletteSearch}
              disabled={!draft}
              nodePalette={filteredNodePalette}
              toolPalette={filteredToolPalette}
              onPaletteTabChange={(value) => setPaletteTab(value)}
              onPaletteSearchChange={(value) => setPaletteSearch(value)}
              onAddNode={(type) => onAddNode(type)}
              onAddTool={onAddToolPreset}
              onPaletteDragStart={onPaletteDragStart}
              getNodeLabel={getNodeLabel}
              pillClassForNodeType={pillClassForNodeType}
            />

            <div className="workflow-editor-canvas-shell">
              <WorkflowCanvas
                nodes={flowNodes}
                edges={flowEdges}
                nodeTypes={nodeTypes}
                defaultEdgeOptions={defaultEdgeOptions}
                onInit={(instance) => setReactFlowInstance(instance)}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeSelect={(nodeId) => {
                  setSelectedNodeId(nodeId);
                  setSelectedEdgeId(undefined);
                  setInspectorTab("settings");
                }}
                onEdgeSelect={(edgeId) => {
                  setSelectedEdgeId(edgeId);
                  setSelectedNodeId(undefined);
                  setInspectorTab("settings");
                }}
                onPaneClick={() => {
                  setSelectedNodeId(undefined);
                  setSelectedEdgeId(undefined);
                }}
                onDragOver={onFlowDragOver}
                onDrop={onFlowDrop}
                minimapNodeColor={minimapNodeColor}
              />
            </div>
          </div>

          <WorkflowInspector
            draft={draft}
            selectedNode={selectedDraftNode}
            selectedEdge={selectedDraftEdge}
            selectedEdgeSourceNode={selectedEdgeSourceNode}
            selectedEdgeTargetNode={selectedEdgeTargetNode}
            selectedRoutes={selectedRoutes}
            inspectorTab={inspectorTab}
            configText={configText}
            runInputText={runInputText}
            runResult={runResult}
            nodeLastRun={nodeLastRun}
            lastRunLoading={lastRunLoading}
            running={running}
            nodeRunning={nodeRunning}
            models={availableModels}
            tools={availableTools}
            knowledgeBases={availableKnowledgeBases}
            publishedForm={publishedForm}
            onInspectorTabChange={(tab) => setInspectorTab(tab)}
            onConfigTextChange={(value) => setConfigText(value)}
            onRunInputTextChange={(value) => setRunInputText(value)}
            onApplyConfig={onApplyConfig}
            onRunWorkflow={onRun}
            onRunNode={onRunSelectedNode}
            onUpdateSelectedNode={onUpdateSelectedNode}
            onReplaceSelectedNodeConfig={onReplaceSelectedNodeConfig}
            onReplaceSelectedEdgeConfig={onReplaceSelectedEdgeConfig}
            getNodeLabel={getNodeLabel}
            getBranchLabel={getBranchLabel}
            pillClassForNodeType={pillClassForNodeType}
            describeNode={describeNode}
            configExample={configExample}
            formatTimestamp={formatTimestamp}
          />
        </div>
      </div>

      <Modal open={createOpen} title={t("workflow.createTitle")} onCancel={() => setCreateOpen(false)} onOk={onCreateWorkflow} okText={t("common.create")} cancelText={t("common.cancel")} confirmLoading={creating}>
        <Form form={createForm} layout="vertical">
          <Form.Item name="name" label={t("common.name")} rules={[{ required: true }]}>
            <Input placeholder={t("workflow.namePlaceholder")} />
          </Form.Item>
          <Form.Item name="description" label={t("common.description")}>
            <Input.TextArea rows={3} placeholder={t("workflow.descriptionPlaceholder")} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

