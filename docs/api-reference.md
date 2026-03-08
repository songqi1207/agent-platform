# API Reference

Base URL: `http://127.0.0.1:8000/api/v1`

Health endpoint: `GET /healthz`

## Agents

### Create Agent

`POST /agents`

```json
{
  "name": "support-agent",
  "description": "customer support",
  "system_prompt": "You are a support assistant.",
  "model_name": "mock-gpt",
  "temperature": 0.2,
  "use_rag": false,
  "allow_tools": true
}
```

### List Agents

`GET /agents`

### Get Agent

`GET /agents/{agent_id}`

### Update Agent

`PUT /agents/{agent_id}`

### Publish Agent

`POST /agents/{agent_id}/publish`

---

## Chat

### Chat Completion

`POST /chat/completions`

```json
{
  "agent_id": "agent-id",
  "session_id": "session-001",
  "user_id": "u1",
  "message": "what time is it"
}
```

### Get Conversation

`GET /conversations/{session_id}?agent_id=...`

---

## Tools

### List Tools

`GET /tools`

### Create Tool

`POST /tools`

### Bind Tool to Agent

`POST /agents/{agent_id}/tools/{tool_id}/bind`

---

## Knowledge / RAG

### Create Knowledge Base

`POST /knowledge/bases`

```json
{
  "name": "product_docs",
  "description": "official product docs"
}
```

### List Knowledge Bases

`GET /knowledge/bases`

### List Documents

`GET /knowledge/documents?knowledge_base_id=...`

### Upload Document

`POST /knowledge/documents/upload` (`multipart/form-data`)

Form fields:

- `knowledge_base_id`
- `file` (`txt`, `md`, `pdf`)

### Index Document

`POST /knowledge/documents/{doc_id}/index`

### Retrieve

`POST /knowledge/retrieve`

```json
{
  "query": "refund policy",
  "agent_id": "agent-id",
  "knowledge_base_ids": [],
  "top_k": 3
}
```

### Bind Knowledge Base to Agent

`POST /agents/{agent_id}/knowledge/{knowledge_base_id}/bind`

---

## Evaluation

### Create Dataset

`POST /eval/datasets`

```json
{
  "name": "support_eval_v1",
  "description": "basic evaluation set",
  "cases": [
    {
      "question": "what time is it",
      "expected_answer": "contains time",
      "reference_keywords": ["time", "now"]
    }
  ]
}
```

### List Datasets

`GET /eval/datasets`

### Run Evaluation

`POST /eval/run`

```json
{
  "dataset_id": "dataset-id",
  "agent_id": "agent-id"
}
```

### Get Evaluation Results

`GET /eval/results/{task_id}`

---

## Logs

### List Logs

`GET /logs?limit=50`

### Get Log by Request ID

`GET /logs/{request_id}`

---

## Typical cURL Flow

1. Create and publish agent.
2. Bind built-in tools.
3. Create knowledge base and bind to agent.
4. Upload and index document.
5. Chat with the published agent.
6. Inspect run logs.
7. Run evaluation and inspect results.

