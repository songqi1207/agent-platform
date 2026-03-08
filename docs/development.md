# Development Guide

## Prerequisites

- Python 3.11+
- Node.js 18+
- npm 9+

## Backend Setup

```bash
cd backend
python -m venv .venv
.venv/bin/pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Windows PowerShell example:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

## Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

## Configuration

Copy and customize:

```bash
cp backend/.env.example backend/.env
```

Important variables:

- `DATABASE_URL`: default SQLite for local.
- `DATA_DIR`: uploaded docs storage.
- `LLM_PROVIDER`: `mock` or `openai_compatible`.
- `LLM_API_BASE`: remote compatible API base.
- `LLM_API_KEY`: remote API key.

## Common Workflows

### Add a New Tool

1. Implement runtime in `backend/app/tools/`.
2. Register in `BUILTIN_TOOLS`.
3. Start backend once to auto-seed tool rows.
4. Bind tool to agent in UI/API.

### Add a New API Module

1. Add model(s) in `models/`.
2. Add repository queries.
3. Add service orchestration.
4. Add schema and router.
5. Include router in `app/main.py`.

### Switch to Real LLM

1. Set `LLM_PROVIDER=openai_compatible`.
2. Set `LLM_API_BASE` and `LLM_API_KEY`.
3. Use non-`mock-gpt` model name in agent config.

## Troubleshooting

### Dependency Install Fails (SSL)

- Verify system certificates/proxy settings.
- Try trusted mirror if your environment requires it.

### Chat Returns Mock Fallback Marker

- Response ends with `[remote_llm_failed_fallback=true]`.
- Check `LLM_*` env values and API accessibility.

### RAG Returns Empty

- Ensure the document is indexed (`status=indexed`).
- Ensure the agent is bound to a knowledge base.
- Check query relevance and chunk size config.

### Evaluation Run Fails

- Agent must have a published version.
- Dataset must contain at least one case.

