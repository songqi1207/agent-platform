# Mini Agent Platform

Mini Agent Platform is a simplified "Mini Dify" style project with:

- Agent create/edit/publish
- Multi-turn chat
- Tool calling
- Knowledge base Q&A (RAG)
- Run logs and trace
- Basic evaluation pipeline

## Project Structure

```text
backend/    FastAPI + SQLAlchemy
frontend/   React + Vite + Ant Design + Tailwind CSS
docs/       Architecture, API, and run guides
```

## Quick Start

### Backend

```bash
python3 -m venv .venv
source .venv/bin/activate
cd backend
../.venv/bin/python -m pip install -r requirements.txt -i https://mirrors.aliyun.com/pypi/simple/
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Key URLs

- Backend health: `http://127.0.0.1:8000/healthz`
- Swagger UI: `http://127.0.0.1:8000/docs`
- Frontend: `http://127.0.0.1:5173`

## Environment Variables

See [backend/.env.example](C:/code/python/AI/agent-platform/backend/.env.example).

Core variables:

- `DATABASE_URL`
- `DATA_DIR`
- `RAG_CHUNK_SIZE`
- `RAG_CHUNK_OVERLAP`
- `LLM_PROVIDER`
- `LLM_API_BASE`
- `LLM_API_KEY`

## Documentation

- [Docs Index](C:/code/python/AI/agent-platform/docs/README.md)
- [Architecture](C:/code/python/AI/agent-platform/docs/architecture.md)
- [API Reference](C:/code/python/AI/agent-platform/docs/api-reference.md)
- [Development Guide](C:/code/python/AI/agent-platform/docs/development.md)
- [Demo Walkthrough](C:/code/python/AI/agent-platform/docs/demo-walkthrough.md)
- [DB Changelog](C:/code/python/AI/agent-platform/docs/db-changelog/README.md)
