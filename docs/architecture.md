# Architecture

## Goal

Build a minimal but extensible Agent platform with a complete loop:

`agent config -> published version -> chat runtime -> tools/RAG -> answer -> logs -> eval`

## High-Level Modules

### Frontend (`frontend/src`)

- `layout/`: admin shell.
- `pages/`: dashboard, agent, playground, tools, knowledge, eval, logs.
- `api/`: HTTP wrappers.
- `router/`: route registration.

### Backend (`backend/app`)

- `routers/`: HTTP entry points.
- `services/`: business orchestration.
- `repositories/`: DB access.
- `models/`: SQLAlchemy tables.
- `tools/`: tool runtime implementations.
- `providers/`: LLM providers.

## Layering Rules

- Router only validates/returns HTTP shapes.
- Service owns business flow and cross-module orchestration.
- Repository only does persistence queries.
- Model maps DB tables.

## Core Runtime Chains

### Agent Publish Chain

1. Save draft config in `agents`.
2. Publish creates immutable snapshot in `agent_versions`.
3. Runtime always reads latest published version.

### Chat Chain

1. Receive `POST /api/v1/chat/completions`.
2. Load published agent version.
3. Load/create conversation by `agent_id + session_id`.
4. If `use_rag=true`, retrieve top chunks from agent-bound knowledge bases.
5. If `allow_tools=true`, plan and execute tool calls.
6. Generate answer via mock or OpenAI-compatible provider.
7. Persist user/tool/assistant messages.
8. Persist run log (latency, tool trace, rag context, status).

### Knowledge Index Chain

1. Upload doc to local storage (`DATA_DIR/uploads`).
2. Parse text.
3. Chunk by `RAG_CHUNK_SIZE` and overlap.
4. Create hashed embedding vector per chunk.
5. Persist chunks in `knowledge_chunks`.
6. Query time does cosine similarity over stored vectors.

### Evaluation Chain

1. Create dataset with cases.
2. Run eval task against one published agent.
3. Execute each case via chat service.
4. Score with keyword hit + token similarity.
5. Persist run summary and case-level results.

## Data Model Summary

- Agent: `agents`, `agent_versions`
- Chat: `conversations`, `messages`
- Tools: `tools`, `agent_tools`
- Knowledge: `knowledge_bases`, `knowledge_documents`, `knowledge_chunks`, `agent_knowledge_bases`
- Eval: `eval_datasets`, `eval_cases`, `eval_runs`, `eval_results`
- Observability: `run_logs`

## Design Notes

- SQLite is default for local MVP, but structure is ready for PostgreSQL.
- RAG vectorization is local hash-vector for no-extra-dependency startup.
- LLM service supports fallback: remote provider failure falls back to mock response.
- Logs are first-class to support debugging and interview storytelling.

