# Config Directory

This project uses a shared env style similar to `.env.local`.

Recommended files:

- `config/.env.local`: local machine secrets and overrides

Optional files:

- `config/.env`: shared non-secret defaults
- `config/.env.development`
- `config/.env.production`

Load behavior:

- Backend loads `config/.env`, then `config/.env.local`
- Frontend Vite reads from `config/` through `envDir`
- `config/.env.local` is the main file you should edit locally

Template files:

- `config/.env.example`
- `config/.env.local.example`

Runtime toggles:

- `LLM_RUNTIME=native|langchain`
- `WORKFLOW_RUNTIME=native|langgraph`
