from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.db import SessionLocal, init_db
from app.routers import agent, chat, eval, knowledge, log, model_provider, tool, workflow
from app.services.model_provider_service import ModelProviderService
from app.services.tool_service import ToolService

app = FastAPI(title=settings.app_name, version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()
    with SessionLocal() as db:
        ToolService(db).ensure_builtin_tools()
        ModelProviderService(db).ensure_builtin_providers()


@app.get("/healthz")
def healthz():
    return {"status": "ok"}


app.include_router(agent.router, prefix="/api/v1")
app.include_router(chat.router, prefix="/api/v1")
app.include_router(tool.router, prefix="/api/v1")
app.include_router(knowledge.router, prefix="/api/v1")
app.include_router(eval.router, prefix="/api/v1")
app.include_router(log.router, prefix="/api/v1")
app.include_router(workflow.router, prefix="/api/v1")
app.include_router(model_provider.router, prefix="/api/v1")
