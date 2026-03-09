from __future__ import annotations

from collections import defaultdict
from time import perf_counter
from threading import Lock
from typing import TYPE_CHECKING, Annotated, TypedDict

from app.services.errors import BadRequestError

if TYPE_CHECKING:
    from app.services.workflow_service import WorkflowService


def _merge_node_results(left: dict[str, dict], right: dict[str, dict]) -> dict[str, dict]:
    return {**(left or {}), **(right or {})}


def _merge_execution_order(left: list[str], right: list[str]) -> list[str]:
    return (left or []) + (right or [])


def _pick_latest_output(left: dict, right: dict) -> dict:
    return right or left or {}


class WorkflowState(TypedDict, total=False):
    input_json: dict
    node_results: Annotated[dict[str, dict], _merge_node_results]
    execution_order: Annotated[list[str], _merge_execution_order]
    final_output: Annotated[dict, _pick_latest_output]


class LangGraphNodeError(Exception):
    def __init__(self, *, node_id: str, message: str, state_snapshot: WorkflowState):
        super().__init__(message)
        self.node_id = node_id
        self.message = message
        self.state_snapshot = state_snapshot


class LangGraphWorkflowRunner:
    SUPPORTED_NODE_TYPES = {
        "start",
        "llm",
        "retrieval",
        "tool",
        "if_else",
        "parallel",
        "join",
        "end",
    }

    def __init__(self, service: WorkflowService):
        self.service = service
        self.repo = service.repo
        self.outgoing_edges: dict[str, list] = defaultdict(list)
        self.incoming_edges: dict[str, list] = defaultdict(list)
        self.step_buffer: list[dict] = []
        self.step_lock = Lock()

    @staticmethod
    def _has_langgraph() -> bool:
        try:
            import langgraph  # noqa: F401
        except ImportError:
            return False
        return True

    def can_run(self, workflow) -> bool:
        if not self._has_langgraph():
            return False

        nodes = list(workflow.nodes or [])
        if not nodes:
            return False

        node_map = {node.id: node for node in nodes}
        outgoing_edges: dict[str, list] = defaultdict(list)
        incoming_edges: dict[str, list] = defaultdict(list)

        for edge in workflow.edges or []:
            if edge.source_node_id not in node_map or edge.target_node_id not in node_map:
                return False
            outgoing_edges[edge.source_node_id].append(edge)
            incoming_edges[edge.target_node_id].append(edge)

        start_nodes = [node for node in nodes if str(node.node_type).lower().strip() == "start"]
        end_nodes = [node for node in nodes if str(node.node_type).lower().strip() == "end"]
        if len(start_nodes) != 1 or len(end_nodes) != 1:
            return False

        for node in nodes:
            node_type = str(node.node_type).lower().strip()
            if node_type not in self.SUPPORTED_NODE_TYPES:
                return False

            outgoing = outgoing_edges.get(node.id, [])
            if node_type == "if_else":
                branches = {self.service._edge_branch_key(edge) for edge in outgoing}
                if not {"true", "false"}.issubset(branches):
                    return False
                continue
            if node_type == "parallel":
                if len(outgoing) < 2:
                    return False
                continue
            if node_type == "join" and len(outgoing) > 1:
                return False
            if node_type == "end":
                if outgoing:
                    return False
                continue
            if len(outgoing) > 1:
                return False

        return True

    def run(self, workflow, payload, *, stop_at_node_id: str | None = None):
        from langgraph.graph import END, START, StateGraph

        ordered_nodes = sorted(workflow.nodes, key=self.service._node_sort_key)
        node_map = {node.id: node for node in ordered_nodes}
        self.outgoing_edges = defaultdict(list)
        self.incoming_edges = defaultdict(list)
        self.step_buffer = []

        for edge in workflow.edges:
            if edge.source_node_id not in node_map or edge.target_node_id not in node_map:
                continue
            self.outgoing_edges[edge.source_node_id].append(edge)
            self.incoming_edges[edge.target_node_id].append(edge)

        start_node = next((node for node in ordered_nodes if node.node_type == "start"), None)
        if not start_node:
            raise BadRequestError("Workflow has no start node for LangGraph runtime.")

        run = self.repo.create_run(
            {
                "workflow_id": workflow.id,
                "input_json": payload.input_json,
                "output_json": {},
                "status": "running",
                "error_message": "",
            }
        )

        try:
            builder = StateGraph(WorkflowState)
            for node in ordered_nodes:
                builder.add_node(node.id, self._build_node_executor(node, run.id, stop_at_node_id=stop_at_node_id))

            builder.add_edge(START, start_node.id)

            for node in ordered_nodes:
                node_type = str(node.node_type).lower().strip()
                outgoing = self.outgoing_edges.get(node.id, [])

                if node_type == "if_else":
                    builder.add_conditional_edges(
                        node.id,
                        self._build_route_selector(node.id),
                        self._build_branch_mapping(outgoing),
                    )
                    continue

                if node.id == stop_at_node_id or node_type == "end" or not outgoing:
                    builder.add_edge(node.id, END)
                    continue

                if node_type == "parallel":
                    for edge in outgoing:
                        builder.add_edge(node.id, edge.target_node_id)
                    continue

                for edge in outgoing[:1]:
                    builder.add_edge(node.id, edge.target_node_id)

            graph = builder.compile()
            state = graph.invoke(
                {
                    "input_json": payload.input_json,
                    "node_results": {},
                    "execution_order": [],
                    "final_output": {},
                }
            )
        except LangGraphNodeError as exc:
            self._flush_step_buffer()
            return self.repo.complete_run(
                run,
                output_json={
                    "workflow_name": workflow.name,
                    "runtime": "langgraph",
                    "failed_node": exc.node_id,
                    "error": exc.message,
                    "node_results": exc.state_snapshot.get("node_results", {}),
                    "execution_order": exc.state_snapshot.get("execution_order", []),
                },
                status="failed",
                error_message=exc.message,
            )
        except Exception as exc:
            self._flush_step_buffer()
            return self.repo.complete_run(
                run,
                output_json={
                    "workflow_name": workflow.name,
                    "runtime": "langgraph",
                    "error": str(exc),
                },
                status="failed",
                error_message=str(exc),
            )

        self._flush_step_buffer()
        result = state.get("final_output") or self.service._latest_node_output({"nodes": state.get("node_results", {})})
        return self.repo.complete_run(
            run,
            output_json={
                "workflow_name": workflow.name,
                "runtime": "langgraph",
                "summary": "Workflow executed successfully through LangGraph."
                if not stop_at_node_id
                else "Node executed successfully through LangGraph.",
                "result": result,
                "stopped_at_node": stop_at_node_id,
                "node_results": state.get("node_results", {}),
                "execution_order": state.get("execution_order", []),
            },
            status="success",
        )

    def _record_step(self, payload: dict) -> None:
        with self.step_lock:
            self.step_buffer.append(payload)

    def _flush_step_buffer(self) -> None:
        while self.step_buffer:
            payload = self.step_buffer.pop(0)
            self.repo.add_run_step(payload)

    def _build_node_executor(self, node, run_id: str, *, stop_at_node_id: str | None = None):
        def executor(state: WorkflowState) -> WorkflowState:
            started_at = perf_counter()
            raw_config = node.config_json or {}
            context = {
                "input": dict(state.get("input_json") or {}),
                "nodes": dict(state.get("node_results") or {}),
                "execution_order": list(state.get("execution_order") or []),
            }
            resolved_config = self.service._resolve_value(raw_config, context)
            incoming_sources = [
                edge.source_node_id
                for edge in self.incoming_edges.get(node.id, [])
                if edge.source_node_id in context["nodes"]
            ]
            step_input = {
                "node_type": node.node_type,
                "resolved_config": resolved_config,
                "available_nodes": list(context["nodes"].keys()),
                "incoming_sources": incoming_sources,
            }

            try:
                output_json = self.service._execute_node(
                    node.node_type,
                    raw_config=raw_config,
                    config=resolved_config,
                    context=context,
                    incoming_sources=incoming_sources,
                )
                self._record_step(
                    {
                        "run_id": run_id,
                        "node_id": node.id,
                        "input_json": step_input,
                        "output_json": output_json,
                        "status": "success",
                        "latency_ms": int((perf_counter() - started_at) * 1000),
                        "error_message": "",
                    }
                )

                final_output = state.get("final_output") or {}
                if (
                    str(node.node_type).lower().strip() == "end"
                    or not self.outgoing_edges.get(node.id)
                    or node.id == stop_at_node_id
                ):
                    final_output = output_json

                return {
                    "node_results": {node.id: output_json},
                    "execution_order": [node.id],
                    "final_output": final_output,
                }
            except Exception as exc:
                failed_output = {
                    "type": "failed",
                    "error": str(exc),
                }
                self._record_step(
                    {
                        "run_id": run_id,
                        "node_id": node.id,
                        "input_json": step_input,
                        "output_json": {},
                        "status": "failed",
                        "latency_ms": int((perf_counter() - started_at) * 1000),
                        "error_message": str(exc),
                    }
                )

                node_results = dict(state.get("node_results") or {})
                node_results[node.id] = failed_output
                raise LangGraphNodeError(
                    node_id=node.id,
                    message=str(exc),
                    state_snapshot={
                        "node_results": node_results,
                        "execution_order": list(state.get("execution_order") or []),
                        "final_output": state.get("final_output") or {},
                    },
                ) from exc

        return executor

    @staticmethod
    def _build_branch_mapping(edges: list) -> dict[str, str]:
        mapping: dict[str, str] = {}
        for edge in edges:
            branch = str(getattr(edge, "source_handle", "") or "").strip().lower()
            if not branch:
                condition_json = getattr(edge, "condition_json", {}) or {}
                if isinstance(condition_json, dict):
                    branch = str(condition_json.get("branch") or "").strip().lower()
            if branch in {"true", "false"}:
                mapping[branch] = edge.target_node_id
        return mapping

    @staticmethod
    def _build_route_selector(node_id: str):
        def route(state: WorkflowState) -> str:
            output = (state.get("node_results") or {}).get(node_id, {})
            branch = str(output.get("selected_branch") or "false").strip().lower()
            return "true" if branch == "true" else "false"

        return route
