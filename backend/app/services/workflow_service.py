import re
from collections import defaultdict
from collections.abc import Mapping
from time import perf_counter

from sqlalchemy.orm import Session

from app.core.config import settings
from app.repositories.workflow_repo import WorkflowRepository
from app.schemas.knowledge import RetrieveRequest
from app.schemas.workflow import WorkflowCreate, WorkflowGraphRequest, WorkflowRunRequest, WorkflowUpdate
from app.services.errors import BadRequestError, NotFoundError
from app.services.knowledge_service import KnowledgeService
from app.services.langgraph_runner import LangGraphWorkflowRunner
from app.services.llm_service import LLMService
from app.services.tool_service import ToolService


TEMPLATE_PATTERN = re.compile(r"{{\s*([^{}]+?)\s*}}")
INPUT_FIELD_TYPES = {"text", "textarea", "number", "boolean", "select"}


class WorkflowService:
    def __init__(self, db: Session):
        self.repo = WorkflowRepository(db)
        self.knowledge_service = KnowledgeService(db)
        self.tool_service = ToolService(db)
        self.llm_service = LLMService(db)

    def create_workflow(self, payload: WorkflowCreate):
        return self.repo.create(payload.model_dump())

    def list_workflows(self):
        return self.repo.list_workflows()

    def get_workflow(self, workflow_id: str):
        workflow = self.repo.get_by_id(workflow_id)
        if not workflow:
            raise NotFoundError(f"Workflow not found: {workflow_id}")
        return workflow

    def update_workflow(self, workflow_id: str, payload: WorkflowUpdate):
        workflow = self.get_workflow(workflow_id)
        updates = payload.model_dump(exclude_none=True)
        if not updates:
            return workflow
        return self.repo.update(workflow, updates)

    def save_graph(self, workflow_id: str, payload: WorkflowGraphRequest):
        self.get_workflow(workflow_id)
        self._validate_graph(payload.nodes, payload.edges)
        return self.repo.replace_graph(
            workflow_id,
            [item.model_dump() for item in payload.nodes],
            [item.model_dump() for item in payload.edges],
        )

    def publish_workflow(self, workflow_id: str):
        workflow = self.get_workflow(workflow_id)
        self._validate_graph(workflow.nodes, workflow.edges)
        input_schema = self._extract_start_input_schema(workflow.nodes)
        self.repo.publish_version(workflow, input_schema_json=input_schema)
        return self.get_workflow(workflow_id)

    def get_published_form(self, workflow_id: str):
        self.get_workflow(workflow_id)
        version = self.repo.get_latest_version(workflow_id)
        if not version:
            raise NotFoundError(f"Published workflow form not found: {workflow_id}")
        return {
            "workflow_id": workflow_id,
            "version": version.version,
            "name": version.name,
            "description": version.description,
            "input_schema_json": version.input_schema_json or [],
        }

    def run_workflow(self, workflow_id: str, payload: WorkflowRunRequest):
        workflow = self.get_workflow(workflow_id)
        self._validate_graph(workflow.nodes, workflow.edges)

        if settings.workflow_runtime.lower().strip() == "langgraph":
            runner = LangGraphWorkflowRunner(self)
            if runner.can_run(workflow):
                return runner.run(workflow, payload)

        return self._run_workflow_native(workflow, payload)

    def run_workflow_node(self, workflow_id: str, node_id: str, payload: WorkflowRunRequest):
        workflow = self.get_workflow(workflow_id)
        self._validate_graph(workflow.nodes, workflow.edges)
        if not any(node.id == node_id for node in workflow.nodes):
            raise NotFoundError(f"Workflow node not found: {node_id}")

        if settings.workflow_runtime.lower().strip() == "langgraph":
            runner = LangGraphWorkflowRunner(self)
            if runner.can_run(workflow):
                return runner.run(workflow, payload, stop_at_node_id=node_id)

        return self._run_workflow_native(workflow, payload, stop_at_node_id=node_id)

    def get_last_node_run(self, workflow_id: str, node_id: str):
        workflow = self.get_workflow(workflow_id)
        if not any(node.id == node_id for node in workflow.nodes):
            raise NotFoundError(f"Workflow node not found: {node_id}")

        row = self.repo.get_latest_node_run_step(workflow_id, node_id)
        if not row:
            return None
        run, step = row
        return {
            "run_id": run.id,
            "workflow_id": workflow_id,
            "node_id": node_id,
            "status": step.status,
            "run_status": run.status,
            "input_json": step.input_json,
            "output_json": step.output_json,
            "latency_ms": step.latency_ms,
            "error_message": step.error_message,
            "started_at": run.started_at,
            "finished_at": run.finished_at,
        }

    def _run_workflow_native(self, workflow, payload: WorkflowRunRequest, *, stop_at_node_id: str | None = None):

        ordered_nodes = sorted(workflow.nodes, key=self._node_sort_key)
        if not ordered_nodes:
            raise BadRequestError("Workflow has no nodes to run.")

        node_map = {node.id: node for node in ordered_nodes}
        incoming_edges: dict[str, list] = defaultdict(list)
        outgoing_edges: dict[str, list] = defaultdict(list)
        for edge in workflow.edges:
            if edge.source_node_id not in node_map or edge.target_node_id not in node_map:
                continue
            incoming_edges[edge.target_node_id].append(edge)
            outgoing_edges[edge.source_node_id].append(edge)

        entry_nodes = [node for node in ordered_nodes if node.node_type == "start"] or [
            node for node in ordered_nodes if not incoming_edges.get(node.id)
        ]
        if not entry_nodes:
            raise BadRequestError("Workflow has no entry node to run.")

        run = self.repo.create_run(
            {
                "workflow_id": workflow.id,
                "input_json": payload.input_json,
                "output_json": {},
                "status": "running",
                "error_message": "",
            }
        )

        context: dict[str, dict] = {
            "input": payload.input_json,
            "nodes": {},
            "execution_order": [],
        }
        final_output: dict = {}
        node_state: dict[str, str] = {node.id: "pending" for node in ordered_nodes}
        disabled_edges: set[str] = set()
        tolerant_nodes: set[str] = set()
        tolerated_failures: list[dict] = []
        entry_ids = {node.id for node in entry_nodes}

        made_progress = True
        while made_progress:
            made_progress = False
            for node in ordered_nodes:
                if node_state[node.id] != "pending":
                    continue
                if not self._is_node_ready(node, entry_ids, incoming_edges, node_state, disabled_edges):
                    continue

                made_progress = True
                started_at = perf_counter()
                raw_config = node.config_json or {}
                resolved_config = self._resolve_value(raw_config, context)
                active_incoming_sources = [
                    edge.source_node_id for edge in incoming_edges.get(node.id, []) if edge.id not in disabled_edges
                ]
                step_input = {
                    "node_type": node.node_type,
                    "resolved_config": resolved_config,
                    "available_nodes": list(context["nodes"].keys()),
                    "incoming_sources": active_incoming_sources,
                }

                try:
                    output_json = self._execute_node(
                        node.node_type,
                        raw_config=raw_config,
                        config=resolved_config,
                        context=context,
                        incoming_sources=active_incoming_sources,
                    )
                    context["nodes"][node.id] = output_json
                    context["execution_order"].append(node.id)
                    final_output = output_json
                    node_state[node.id] = "success"
                    self.repo.add_run_step(
                        {
                            "run_id": run.id,
                            "node_id": node.id,
                            "input_json": step_input,
                            "output_json": output_json,
                            "status": "success",
                            "latency_ms": int((perf_counter() - started_at) * 1000),
                            "error_message": "",
                        }
                    )

                    if node.id == stop_at_node_id:
                        return self.repo.complete_run(
                            run,
                            output_json={
                                "workflow_name": workflow.name,
                                "runtime": "native",
                                "summary": "Node executed successfully through native runtime.",
                                "result": output_json,
                                "stopped_at_node": stop_at_node_id,
                                "node_results": context["nodes"],
                                "execution_order": context["execution_order"],
                                "node_states": node_state,
                            },
                            status="success",
                        )

                    selected_edges = self._select_outgoing_edges(node.node_type, output_json, outgoing_edges.get(node.id, []))
                    selected_ids = {edge.id for edge in selected_edges}
                    if node.node_type == "parallel" and bool(resolved_config.get("continue_on_error")):
                        for edge in selected_edges:
                            self._mark_tolerant_branch(
                                edge.target_node_id,
                                incoming_edges=incoming_edges,
                                outgoing_edges=outgoing_edges,
                                tolerant_nodes=tolerant_nodes,
                            )
                    for edge in outgoing_edges.get(node.id, []):
                        if edge.id in selected_ids:
                            continue
                        self._disable_branch(
                            edge,
                            node_map=node_map,
                            incoming_edges=incoming_edges,
                            outgoing_edges=outgoing_edges,
                            node_state=node_state,
                            disabled_edges=disabled_edges,
                            run_id=run.id,
                        )
                except Exception as exc:
                    node_state[node.id] = "failed"
                    context["nodes"][node.id] = {
                        "type": "failed",
                        "error": str(exc),
                    }
                    self.repo.add_run_step(
                        {
                            "run_id": run.id,
                            "node_id": node.id,
                            "input_json": step_input,
                            "output_json": {},
                            "status": "failed",
                            "latency_ms": int((perf_counter() - started_at) * 1000),
                            "error_message": str(exc),
                        }
                    )
                    if node.id in tolerant_nodes:
                        tolerated_failures.append(
                            {
                                "node_id": node.id,
                                "error": str(exc),
                            }
                        )
                        for edge in outgoing_edges.get(node.id, []):
                            self._disable_branch(
                                edge,
                                node_map=node_map,
                                incoming_edges=incoming_edges,
                                outgoing_edges=outgoing_edges,
                                node_state=node_state,
                                disabled_edges=disabled_edges,
                                run_id=run.id,
                            )
                        continue
                    return self.repo.complete_run(
                        run,
                        output_json={
                            "workflow_name": workflow.name,
                            "runtime": "native",
                            "failed_node": node.id,
                            "error": str(exc),
                            "node_results": context["nodes"],
                            "node_states": node_state,
                        },
                        status="failed",
                        error_message=str(exc),
                    )

        blocked_nodes = [node.id for node in ordered_nodes if node_state[node.id] == "pending"]
        if blocked_nodes:
            error_message = (
                "Workflow cannot continue because some nodes are unreachable or waiting on unresolved inputs: "
                + ", ".join(blocked_nodes[:5])
            )
            return self.repo.complete_run(
                run,
                output_json={
                    "workflow_name": workflow.name,
                    "runtime": "native",
                    "error": error_message,
                    "blocked_nodes": blocked_nodes,
                    "node_results": context["nodes"],
                    "node_states": node_state,
                },
                status="failed",
                error_message=error_message,
            )

        result = self._resolve_final_output(ordered_nodes, context, final_output)
        return self.repo.complete_run(
            run,
            output_json={
                "workflow_name": workflow.name,
                "runtime": "native",
                "summary": "Workflow executed with branch-level warnings." if tolerated_failures else "Workflow executed successfully.",
                "result": result,
                "stopped_at_node": stop_at_node_id,
                "node_results": context["nodes"],
                "execution_order": context["execution_order"],
                "node_states": node_state,
                "failed_nodes": tolerated_failures,
            },
            status="success_with_errors" if tolerated_failures else "success",
        )

    def get_run(self, run_id: str):
        run = self.repo.get_run(run_id)
        if not run:
            raise NotFoundError(f"Workflow run not found: {run_id}")
        return run

    def _validate_graph(self, nodes: list, edges: list) -> None:
        allowed_node_types = {
            "start",
            "llm",
            "retrieval",
            "tool",
            "if_else",
            "parallel",
            "join",
            "loop",
            "code",
            "end",
        }
        node_map = {node.id: node for node in nodes}
        if not node_map:
            raise BadRequestError("Workflow has no nodes to save.")

        incoming_edges: dict[str, list] = defaultdict(list)
        outgoing_edges: dict[str, list] = defaultdict(list)
        seen_edges: set[tuple[str, str, str, str]] = set()

        for edge in edges:
            if edge.source_node_id not in node_map or edge.target_node_id not in node_map:
                raise BadRequestError("Workflow graph contains an edge pointing to a missing node.")
            if edge.source_node_id == edge.target_node_id:
                raise BadRequestError("Workflow graph does not allow self loops.")

            edge_key = (
                edge.source_node_id,
                edge.target_node_id,
                str(getattr(edge, "source_handle", "") or ""),
                str(getattr(edge, "target_handle", "") or ""),
            )
            if edge_key in seen_edges:
                raise BadRequestError("Workflow graph contains duplicate edges.")
            seen_edges.add(edge_key)

            incoming_edges[edge.target_node_id].append(edge)
            outgoing_edges[edge.source_node_id].append(edge)

        start_nodes = [node for node in nodes if str(node.node_type).lower().strip() == "start"]
        end_nodes = [node for node in nodes if str(node.node_type).lower().strip() == "end"]
        if len(start_nodes) != 1:
            raise BadRequestError("Workflow graph must contain exactly one start node.")
        if len(end_nodes) != 1:
            raise BadRequestError("Workflow graph must contain exactly one end node.")

        for node in nodes:
            node_type = str(node.node_type).lower().strip()
            if node_type not in allowed_node_types:
                raise BadRequestError(f"Unsupported node type in workflow graph: {node_type}")
            incoming = incoming_edges.get(node.id, [])
            outgoing = outgoing_edges.get(node.id, [])

            if node_type == "start" and incoming:
                raise BadRequestError("Start nodes cannot have incoming edges.")
            if node_type == "start":
                self._normalize_input_schema(((getattr(node, "config_json", {}) or {}).get("input_schema") or []))
            if node_type == "end" and outgoing:
                raise BadRequestError("End nodes cannot have outgoing edges.")
            if node_type == "if_else":
                if not outgoing:
                    raise BadRequestError("IF/ELSE nodes must route to at least one downstream node.")
                branch_keys = {self._edge_branch_key(edge) for edge in outgoing}
                invalid = [key for key in branch_keys if key not in {"true", "false"}]
                if invalid:
                    raise BadRequestError("IF/ELSE edges must use the true or false branch handles.")
                if not {"true", "false"}.issubset(branch_keys):
                    raise BadRequestError("IF/ELSE nodes must define both true and false branches.")
            if node_type == "parallel" and len(outgoing) < 2:
                raise BadRequestError("Parallel nodes must connect to at least two downstream branches.")
            if node_type == "join" and len(incoming) < 2:
                raise BadRequestError("Join nodes must have at least two upstream branches.")

    @staticmethod
    def _node_sort_key(node) -> tuple:
        node_type_rank = 0 if getattr(node, "node_type", "") == "start" else 1
        return (
            node_type_rank,
            getattr(node, "position_x", 0),
            getattr(node, "position_y", 0),
            getattr(node, "node_name", ""),
        )

    def _resolve_execution_order(self, nodes: list, edges: list) -> list:
        if not nodes:
            return []

        node_map = {node.id: node for node in nodes}
        if not edges:
            return sorted(nodes, key=self._node_sort_key)

        adjacency: dict[str, list[str]] = defaultdict(list)
        indegree: dict[str, int] = {node.id: 0 for node in nodes}
        for edge in edges:
            if edge.source_node_id not in node_map or edge.target_node_id not in node_map:
                continue
            adjacency[edge.source_node_id].append(edge.target_node_id)
            indegree[edge.target_node_id] += 1

        ready = sorted([node for node in nodes if indegree[node.id] == 0], key=self._node_sort_key)
        ordered: list = []
        while ready:
            current = ready.pop(0)
            ordered.append(current)
            next_nodes = sorted(
                [node_map[node_id] for node_id in adjacency.get(current.id, [])],
                key=self._node_sort_key,
            )
            for target in next_nodes:
                indegree[target.id] -= 1
                if indegree[target.id] == 0:
                    ready.append(target)
                    ready.sort(key=self._node_sort_key)

        if len(ordered) != len(nodes):
            return sorted(nodes, key=self._node_sort_key)
        return ordered

    def _is_node_ready(
        self,
        node,
        entry_ids: set[str],
        incoming_edges: dict[str, list],
        node_state: dict[str, str],
        disabled_edges: set[str],
    ) -> bool:
        if node.id in entry_ids:
            return True

        relevant_edges = [edge for edge in incoming_edges.get(node.id, []) if edge.id not in disabled_edges]
        if not relevant_edges:
            return False

        return all(node_state.get(edge.source_node_id) == "success" for edge in relevant_edges)

    def _disable_branch(
        self,
        edge,
        *,
        node_map: dict[str, object],
        incoming_edges: dict[str, list],
        outgoing_edges: dict[str, list],
        node_state: dict[str, str],
        disabled_edges: set[str],
        run_id: str,
    ) -> None:
        if edge.id in disabled_edges:
            return
        disabled_edges.add(edge.id)
        self._maybe_mark_node_skipped(
            edge.target_node_id,
            node_map=node_map,
            incoming_edges=incoming_edges,
            outgoing_edges=outgoing_edges,
            node_state=node_state,
            disabled_edges=disabled_edges,
            run_id=run_id,
        )

    def _maybe_mark_node_skipped(
        self,
        node_id: str,
        *,
        node_map: dict[str, object],
        incoming_edges: dict[str, list],
        outgoing_edges: dict[str, list],
        node_state: dict[str, str],
        disabled_edges: set[str],
        run_id: str,
    ) -> None:
        if node_state.get(node_id) != "pending":
            return

        node = node_map.get(node_id)
        if not node:
            return

        incoming = incoming_edges.get(node_id, [])
        if incoming and any(edge.id not in disabled_edges for edge in incoming):
            return

        node_state[node_id] = "skipped"
        self.repo.add_run_step(
            {
                "run_id": run_id,
                "node_id": node_id,
                "input_json": {"reason": "branch not selected"},
                "output_json": {"type": "skipped"},
                "status": "skipped",
                "latency_ms": 0,
                "error_message": "",
            }
        )

        for out_edge in outgoing_edges.get(node_id, []):
            if out_edge.id not in disabled_edges:
                disabled_edges.add(out_edge.id)
            self._maybe_mark_node_skipped(
                out_edge.target_node_id,
                node_map=node_map,
                incoming_edges=incoming_edges,
                outgoing_edges=outgoing_edges,
                node_state=node_state,
                disabled_edges=disabled_edges,
                run_id=run_id,
            )

    def _mark_tolerant_branch(
        self,
        node_id: str,
        *,
        incoming_edges: dict[str, list],
        outgoing_edges: dict[str, list],
        tolerant_nodes: set[str],
        visited: set[str] | None = None,
    ) -> None:
        visited = visited or set()
        if node_id in visited:
            return
        visited.add(node_id)

        if len(incoming_edges.get(node_id, [])) > 1:
            return

        tolerant_nodes.add(node_id)
        for edge in outgoing_edges.get(node_id, []):
            self._mark_tolerant_branch(
                edge.target_node_id,
                incoming_edges=incoming_edges,
                outgoing_edges=outgoing_edges,
                tolerant_nodes=tolerant_nodes,
                visited=visited,
            )

    def _resolve_value(self, value, context: dict):
        if isinstance(value, str):
            return self._render_template(value, context)
        if isinstance(value, list):
            return [self._resolve_value(item, context) for item in value]
        if isinstance(value, dict):
            return {key: self._resolve_value(item, context) for key, item in value.items()}
        return value

    def _render_template(self, template: str, context: dict):
        exact_match = TEMPLATE_PATTERN.fullmatch(template.strip())
        if exact_match:
            return self._lookup_path(exact_match.group(1), context)

        def replace(match: re.Match[str]) -> str:
            value = self._lookup_path(match.group(1), context)
            if value is None:
                return ""
            if isinstance(value, (dict, list)):
                return str(value)
            return str(value)

        return TEMPLATE_PATTERN.sub(replace, template)

    @staticmethod
    def _lookup_path(path: str, context: dict):
        current = context
        for segment in path.split("."):
            if isinstance(current, Mapping):
                current = current.get(segment)
            elif isinstance(current, list) and segment.isdigit():
                index = int(segment)
                current = current[index] if 0 <= index < len(current) else None
            else:
                current = None
            if current is None:
                return None
        return current

    def _execute_node(
        self,
        node_type: str,
        *,
        raw_config: dict,
        config: dict,
        context: dict,
        incoming_sources: list[str],
    ) -> dict:
        node_type = node_type.lower().strip()

        if node_type == "start":
            input_schema = self._normalize_input_schema(config.get("input_schema") or [])
            normalized_input = self._apply_start_input_schema(context["input"], input_schema)
            return {
                "type": "start",
                "input": normalized_input,
                "input_schema": input_schema,
            }

        if node_type == "retrieval":
            query = str(config.get("query") or context["input"].get("message") or "").strip()
            if not query:
                raise BadRequestError("retrieval node requires query")
            top_k = int(config.get("top_k") or 3)
            knowledge_base_ids = config.get("knowledge_base_ids") or []
            response = self.knowledge_service.retrieve(
                RetrieveRequest(
                    query=query,
                    knowledge_base_ids=knowledge_base_ids,
                    top_k=top_k,
                )
            )
            items = [
                {
                    "chunk_id": item.chunk_id,
                    "document_id": item.document_id,
                    "score": item.score,
                    "text": item.text,
                }
                for item in response.items
            ]
            return {
                "type": "retrieval",
                "query": query,
                "items": items,
                "texts": [item["text"] for item in items],
            }

        if node_type == "tool":
            tool_name = str(config.get("tool_name") or "").strip()
            if not tool_name:
                raise BadRequestError("tool node requires tool_name")
            arguments = config.get("args") or {}
            if not isinstance(arguments, dict):
                raise BadRequestError("tool node args must be an object")
            result = self.tool_service.execute(tool_name, arguments)
            return {
                "type": "tool",
                "tool_name": tool_name,
                "arguments": arguments,
                "result": result,
            }

        if node_type == "if_else":
            left = config.get("left")
            operator = str(config.get("operator") or "contains").strip().lower()
            right = config.get("right")
            compare_as = str(config.get("compare_as") or "string").strip().lower()
            case_sensitive = bool(config.get("case_sensitive") or False)
            matched = self._evaluate_condition(
                left=left,
                operator=operator,
                right=right,
                compare_as=compare_as,
                case_sensitive=case_sensitive,
            )
            return {
                "type": "if_else",
                "left": left,
                "operator": operator,
                "right": right,
                "matched": matched,
                "selected_branch": "true" if matched else "false",
            }

        if node_type == "parallel":
            return {
                "type": "parallel",
                "mode": str(config.get("mode") or "fan_out"),
                "concurrency_limit": int(config.get("concurrency_limit") or 0),
                "continue_on_error": bool(config.get("continue_on_error") or False),
            }

        if node_type == "join":
            mode = str(config.get("mode") or "object").strip().lower()
            incoming_results = {
                source_id: context["nodes"].get(source_id)
                for source_id in incoming_sources
                if source_id in context["nodes"]
            }
            if mode == "list":
                result = list(incoming_results.values())
            elif mode == "text":
                result = "\n\n".join(
                    self._stringify_join_value(value) for value in incoming_results.values()
                )
            else:
                result = incoming_results

            return {
                "type": "join",
                "mode": mode,
                "sources": incoming_sources,
                "result": result,
            }

        if node_type == "loop":
            items = self._coerce_loop_items(config.get("items"), context, incoming_sources)
            max_iterations = int(config.get("max_iterations") or 0)
            if max_iterations > 0:
                items = items[:max_iterations]

            item_alias = str(raw_config.get("item_alias") or "item").strip() or "item"
            template = raw_config.get("template", "{{loop.item}}")
            results: list = []
            for index, item in enumerate(items):
                loop_context = {
                    "input": context["input"],
                    "nodes": context["nodes"],
                    "loop": {
                        "item": item,
                        "index": index,
                    },
                    item_alias: item,
                }
                results.append(self._resolve_value(template, loop_context))

            result_mode = str(config.get("result_mode") or "list").strip().lower()
            result = "\n".join(str(item) for item in results) if result_mode == "join_text" else results
            return {
                "type": "loop",
                "item_alias": item_alias,
                "count": len(results),
                "results": results,
                "result": result,
            }

        if node_type == "code":
            language = str(config.get("language") or "python").strip().lower()
            if language != "python":
                raise BadRequestError("code node only supports python in the MVP runner")

            snippet = str(raw_config.get("code") or "").strip()
            if not snippet:
                raise BadRequestError("code node requires code")

            result = self._run_code_snippet(
                snippet=snippet,
                input_data=context["input"],
                node_results=context["nodes"],
                incoming={
                    source_id: context["nodes"].get(source_id)
                    for source_id in incoming_sources
                    if source_id in context["nodes"]
                },
                config=config,
            )
            return {
                "type": "code",
                "language": language,
                "result": result,
            }

        if node_type == "llm":
            model_name = str(config.get("model_name") or "mock-gpt").strip()
            temperature = float(config.get("temperature") or 0.2)
            system_prompt = str(config.get("system_prompt") or "You are a helpful AI workflow assistant.")
            prompt = str(config.get("prompt") or config.get("user_input") or context["input"].get("message") or "").strip()
            if not prompt:
                raise BadRequestError("llm node requires prompt")

            rag_context = self._collect_rag_context(context)
            tool_traces = self._collect_tool_traces(context)
            answer = self.llm_service.generate_answer(
                model_name=model_name,
                temperature=temperature,
                system_prompt=system_prompt,
                user_input=prompt,
                history_count=len(context["nodes"]),
                tool_traces=tool_traces,
                rag_context=rag_context,
            )
            return {
                "type": "llm",
                "model_name": model_name,
                "prompt": prompt,
                "text": answer,
            }

        if node_type == "end":
            output = config.get("output")
            if output in (None, ""):
                output = self._latest_node_output(context)
            return {
                "type": "end",
                "result": output,
            }

        raise BadRequestError(f"Unsupported node type: {node_type}")

    def _select_outgoing_edges(self, node_type: str, output_json: dict, edges: list) -> list:
        if not edges:
            return []

        node_type = node_type.lower().strip()
        if node_type == "if_else":
            branch = str(output_json.get("selected_branch") or "").strip().lower()
            explicit_edges = [edge for edge in edges if self._edge_branch_key(edge) in {"true", "false", "default"}]
            if explicit_edges:
                matched = [edge for edge in explicit_edges if self._edge_branch_key(edge) == branch]
                if matched:
                    return matched
                defaults = [edge for edge in explicit_edges if self._edge_branch_key(edge) == "default"]
                return defaults
            return edges if branch == "true" else []
        return edges

    @staticmethod
    def _edge_branch_key(edge) -> str:
        source_handle = str(getattr(edge, "source_handle", "") or "").strip().lower()
        if source_handle:
            return source_handle
        condition_json = getattr(edge, "condition_json", {}) or {}
        if isinstance(condition_json, dict):
            return str(condition_json.get("branch") or "").strip().lower()
        return ""

    def _evaluate_condition(
        self,
        *,
        left,
        operator: str,
        right,
        compare_as: str,
        case_sensitive: bool,
    ) -> bool:
        normalized_left = self._normalize_condition_value(left, compare_as)
        normalized_right = self._normalize_condition_value(right, compare_as)

        if operator == "empty":
            return normalized_left in (None, "", [], {}, ())
        if operator == "not_empty":
            return normalized_left not in (None, "", [], {}, ())
        if operator == "is_true":
            return bool(normalized_left) is True
        if operator == "is_false":
            return bool(normalized_left) is False

        if isinstance(normalized_left, str) and isinstance(normalized_right, str) and not case_sensitive:
            normalized_left = normalized_left.lower()
            normalized_right = normalized_right.lower()

        if operator == "eq":
            return normalized_left == normalized_right
        if operator == "ne":
            return normalized_left != normalized_right
        if operator == "contains":
            return str(normalized_right) in str(normalized_left or "")
        if operator == "not_contains":
            return str(normalized_right) not in str(normalized_left or "")
        if operator == "gt":
            return float(normalized_left or 0) > float(normalized_right or 0)
        if operator == "gte":
            return float(normalized_left or 0) >= float(normalized_right or 0)
        if operator == "lt":
            return float(normalized_left or 0) < float(normalized_right or 0)
        if operator == "lte":
            return float(normalized_left or 0) <= float(normalized_right or 0)

        raise BadRequestError(f"Unsupported if_else operator: {operator}")

    @staticmethod
    def _normalize_condition_value(value, compare_as: str):
        if compare_as == "number":
            try:
                return float(value)
            except (TypeError, ValueError):
                return 0.0
        if compare_as == "boolean":
            if isinstance(value, bool):
                return value
            return str(value).strip().lower() in {"true", "1", "yes", "on"}
        return value

    def _coerce_loop_items(self, value, context: dict, incoming_sources: list[str]) -> list:
        if isinstance(value, list):
            return value

        if value not in (None, ""):
            if isinstance(value, dict):
                for key in ("items", "results", "result"):
                    candidate = value.get(key)
                    if isinstance(candidate, list):
                        return candidate
                return list(value.values())
            return [value]

        for source_id in reversed(incoming_sources):
            source_output = context["nodes"].get(source_id)
            if isinstance(source_output, list):
                return source_output
            if isinstance(source_output, dict):
                for key in ("items", "results", "result"):
                    candidate = source_output.get(key)
                    if isinstance(candidate, list):
                        return candidate
        return []

    @staticmethod
    def _run_code_snippet(
        *,
        snippet: str,
        input_data: dict,
        node_results: dict,
        incoming: dict,
        config: dict,
    ):
        safe_builtins = {
            "len": len,
            "min": min,
            "max": max,
            "sum": sum,
            "sorted": sorted,
            "enumerate": enumerate,
            "range": range,
            "zip": zip,
            "list": list,
            "dict": dict,
            "set": set,
            "tuple": tuple,
            "str": str,
            "int": int,
            "float": float,
            "bool": bool,
            "abs": abs,
            "round": round,
            "any": any,
            "all": all,
        }
        scope = {
            "input": input_data,
            "nodes": node_results,
            "incoming": incoming,
            "config": config,
            "result": None,
            "output": None,
        }
        exec(snippet, {"__builtins__": safe_builtins}, scope)
        if scope.get("result") is not None:
            return scope["result"]
        return scope.get("output")

    def _stringify_join_value(self, value) -> str:
        if isinstance(value, dict):
            if "text" in value:
                return str(value["text"])
            if "result" in value:
                return self._stringify_join_value(value["result"])
        if isinstance(value, list):
            return "\n".join(self._stringify_join_value(item) for item in value)
        return str(value)

    @staticmethod
    def _collect_rag_context(context: dict) -> list[str]:
        rag_context: list[str] = []
        for output in context.get("nodes", {}).values():
            texts = output.get("texts") if isinstance(output, dict) else None
            if isinstance(texts, list):
                rag_context.extend([str(text) for text in texts[:5]])
        return rag_context

    @staticmethod
    def _collect_tool_traces(context: dict) -> list[dict]:
        traces: list[dict] = []
        for output in context.get("nodes", {}).values():
            if not isinstance(output, dict) or output.get("type") != "tool":
                continue
            traces.append(
                {
                    "name": output.get("tool_name", ""),
                    "arguments": output.get("arguments", {}),
                    "result": output.get("result", {}),
                }
            )
        return traces

    @staticmethod
    def _latest_node_output(context: dict):
        nodes = context.get("nodes", {})
        if not nodes:
            return {}
        last_key = next(reversed(nodes))
        return nodes[last_key]

    def _resolve_final_output(self, ordered_nodes: list, context: dict, fallback: dict):
        for node in reversed(ordered_nodes):
            if getattr(node, "node_type", "") == "end":
                return context["nodes"].get(node.id, fallback)
        return fallback

    def _extract_start_input_schema(self, nodes: list) -> list[dict]:
        for node in nodes:
            if str(getattr(node, "node_type", "")).lower().strip() != "start":
                continue
            config = getattr(node, "config_json", {}) or {}
            return self._normalize_input_schema(config.get("input_schema") or [])
        return []

    def _normalize_input_schema(self, fields: list | None) -> list[dict]:
        if not fields:
            return []
        normalized: list[dict] = []
        names: set[str] = set()
        for index, raw_field in enumerate(fields):
            if not isinstance(raw_field, Mapping):
                raise BadRequestError("Start input schema fields must be objects.")
            name = str(raw_field.get("name") or "").strip()
            if not name:
                raise BadRequestError(f"Start input field #{index + 1} requires a name.")
            if name in names:
                raise BadRequestError(f"Duplicated start input field: {name}")
            names.add(name)

            field_type = str(raw_field.get("field_type") or "text").strip().lower()
            if field_type not in INPUT_FIELD_TYPES:
                raise BadRequestError(f"Unsupported start input field type: {field_type}")

            options = raw_field.get("options") or []
            if options and not isinstance(options, list):
                raise BadRequestError(f"Start input field options must be a list: {name}")

            normalized.append(
                {
                    "name": name,
                    "label": str(raw_field.get("label") or name).strip() or name,
                    "field_type": field_type,
                    "required": bool(raw_field.get("required") or False),
                    "default": raw_field.get("default"),
                    "placeholder": str(raw_field.get("placeholder") or "").strip(),
                    "description": str(raw_field.get("description") or "").strip(),
                    "options": [
                        {
                            "label": str(option.get("label") or option.get("value") or "").strip(),
                            "value": option.get("value"),
                        }
                        for option in options
                        if isinstance(option, Mapping)
                    ],
                }
            )
        return normalized

    def _apply_start_input_schema(self, input_json: dict, schema: list[dict]) -> dict:
        if not schema:
            return input_json

        normalized_input = dict(input_json or {})
        for field in schema:
            name = field["name"]
            has_value = name in normalized_input and normalized_input[name] not in (None, "")
            if not has_value and field.get("default") not in (None, ""):
                normalized_input[name] = field.get("default")
                has_value = True
            if field.get("required") and not has_value:
                raise BadRequestError(f"Start input field is required: {name}")
            if not has_value:
                continue
            normalized_input[name] = self._coerce_input_field_value(field, normalized_input[name])
        return normalized_input

    @staticmethod
    def _coerce_input_field_value(field: dict, value):
        field_type = str(field.get("field_type") or "text").strip().lower()
        if field_type == "number":
            try:
                return float(value)
            except (TypeError, ValueError) as exc:
                raise BadRequestError(f"Invalid number for start input field: {field['name']}") from exc
        if field_type == "boolean":
            if isinstance(value, bool):
                return value
            return str(value).strip().lower() in {"true", "1", "yes", "on"}
        if field_type == "select":
            option_values = {option.get("value") for option in field.get("options", [])}
            if option_values and value not in option_values:
                raise BadRequestError(f"Invalid option for start input field: {field['name']}")
        return value
