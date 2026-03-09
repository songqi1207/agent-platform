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
backend/    FastAPI + MYSQL
frontend/   React + Vite + Ant Design + Tailwind CSS
config/     External environment files
docs/       Architecture, API, and run guides
```

## Quick Start

### Backend

```powershell
python -m venv .venv
source .venv/bin/activate
cd backend
python -m pip install -r requirements.txt -i https://mirrors.aliyun.com/pypi/simple/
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

Environment files are now managed outside app directories in [config/README.md](C:/code/python/AI/agent-platform/config/README.md).

Recommended local file:

- `config/.env.local`

Common variables:

- `APP_NAME`
- `APP_ENV`
- `DATABASE_URL`
- `DATA_DIR`
- `RAG_CHUNK_SIZE`
- `RAG_CHUNK_OVERLAP`
- `LLM_PROVIDER`
- `LLM_API_BASE`
- `LLM_API_KEY`
- `VITE_API_BASE_URL`

Example files:

- [.env.example](C:/code/python/AI/agent-platform/config/.env.example)
- [.env.local.example](C:/code/python/AI/agent-platform/config/.env.local.example)
- [config/README.md](C:/code/python/AI/agent-platform/config/README.md)

## Documentation

- [Docs Index](C:/code/python/AI/agent-platform/docs/README.md)
- [Architecture](C:/code/python/AI/agent-platform/docs/architecture.md)
- [API Reference](C:/code/python/AI/agent-platform/docs/api-reference.md)
- [Development Guide](C:/code/python/AI/agent-platform/docs/development.md)
- [Demo Walkthrough](C:/code/python/AI/agent-platform/docs/demo-walkthrough.md)
- [DB Changelog](C:/code/python/AI/agent-platform/docs/db-changelog/README.md)
