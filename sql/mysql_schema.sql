-- Mini Agent Platform MySQL Schema
-- Generated from current SQLAlchemy models
-- Compatible target: MySQL 8.x (JSON supported)

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS agents (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(128) NOT NULL,
  description TEXT NOT NULL,
  system_prompt TEXT NOT NULL,
  model_name VARCHAR(100) NOT NULL,
  temperature DOUBLE NOT NULL,
  use_rag TINYINT(1) NOT NULL DEFAULT 0,
  allow_tools TINYINT(1) NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tools (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(64) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  schema_json JSON NOT NULL,
  tool_type VARCHAR(32) NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS model_providers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  provider_key VARCHAR(64) NOT NULL UNIQUE,
  display_name VARCHAR(128) NOT NULL,
  provider_type VARCHAR(64) NOT NULL,
  description TEXT NOT NULL,
  api_base VARCHAR(512) NOT NULL,
  api_key TEXT NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 0,
  capabilities_json JSON NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS knowledge_bases (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(128) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS workflows (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(128) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(20) NOT NULL,
  version INT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS workflow_versions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  workflow_id VARCHAR(36) NOT NULL,
  version INT NOT NULL,
  name VARCHAR(128) NOT NULL,
  description TEXT NOT NULL,
  graph_json JSON NOT NULL,
  input_schema_json JSON NOT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_workflow_versions_workflow_version (workflow_id, version),
  KEY idx_workflow_versions_workflow_id (workflow_id),
  CONSTRAINT fk_workflow_versions_workflow_id FOREIGN KEY (workflow_id) REFERENCES workflows (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS eval_datasets (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(128) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS agent_versions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  agent_id VARCHAR(36) NOT NULL,
  version INT NOT NULL,
  system_prompt TEXT NOT NULL,
  model_name VARCHAR(100) NOT NULL,
  temperature DOUBLE NOT NULL,
  use_rag TINYINT(1) NOT NULL DEFAULT 0,
  allow_tools TINYINT(1) NOT NULL DEFAULT 0,
  config_json JSON NOT NULL,
  created_at DATETIME NOT NULL,
  KEY idx_agent_versions_agent_id (agent_id),
  CONSTRAINT fk_agent_versions_agent_id FOREIGN KEY (agent_id) REFERENCES agents (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS conversations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  agent_id VARCHAR(36) NOT NULL,
  session_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_conversation_agent_session (agent_id, session_id),
  KEY idx_conversations_agent_id (agent_id),
  KEY idx_conversations_session_id (session_id),
  CONSTRAINT fk_conversations_agent_id FOREIGN KEY (agent_id) REFERENCES agents (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,
  role VARCHAR(20) NOT NULL,
  content TEXT NOT NULL,
  tool_call_json JSON NULL,
  created_at DATETIME NOT NULL,
  KEY idx_messages_conversation_id (conversation_id),
  CONSTRAINT fk_messages_conversation_id FOREIGN KEY (conversation_id) REFERENCES conversations (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS agent_tools (
  id INT AUTO_INCREMENT PRIMARY KEY,
  agent_id VARCHAR(36) NOT NULL,
  tool_id INT NOT NULL,
  UNIQUE KEY uq_agent_tool (agent_id, tool_id),
  KEY idx_agent_tools_agent_id (agent_id),
  KEY idx_agent_tools_tool_id (tool_id),
  CONSTRAINT fk_agent_tools_agent_id FOREIGN KEY (agent_id) REFERENCES agents (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_agent_tools_tool_id FOREIGN KEY (tool_id) REFERENCES tools (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS agent_knowledge_bases (
  id INT AUTO_INCREMENT PRIMARY KEY,
  agent_id VARCHAR(36) NOT NULL,
  knowledge_base_id VARCHAR(36) NOT NULL,
  UNIQUE KEY uq_agent_kb (agent_id, knowledge_base_id),
  KEY idx_agent_knowledge_bases_agent_id (agent_id),
  KEY idx_agent_knowledge_bases_kb_id (knowledge_base_id),
  CONSTRAINT fk_agent_knowledge_bases_agent_id FOREIGN KEY (agent_id) REFERENCES agents (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_agent_knowledge_bases_kb_id FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS knowledge_documents (
  id VARCHAR(36) PRIMARY KEY,
  knowledge_base_id VARCHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  source_type VARCHAR(32) NOT NULL,
  source_path VARCHAR(512) NOT NULL,
  status VARCHAR(32) NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  KEY idx_knowledge_documents_kb_id (knowledge_base_id),
  CONSTRAINT fk_knowledge_documents_kb_id FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  document_id VARCHAR(36) NOT NULL,
  chunk_text TEXT NOT NULL,
  metadata_json JSON NOT NULL,
  created_at DATETIME NOT NULL,
  KEY idx_knowledge_chunks_document_id (document_id),
  CONSTRAINT fk_knowledge_chunks_document_id FOREIGN KEY (document_id) REFERENCES knowledge_documents (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS workflow_nodes (
  id VARCHAR(64) PRIMARY KEY,
  workflow_id VARCHAR(36) NOT NULL,
  node_type VARCHAR(32) NOT NULL,
  node_name VARCHAR(128) NOT NULL,
  position_x INT NOT NULL DEFAULT 0,
  position_y INT NOT NULL DEFAULT 0,
  config_json JSON NOT NULL,
  created_at DATETIME NOT NULL,
  KEY idx_workflow_nodes_workflow_id (workflow_id),
  CONSTRAINT fk_workflow_nodes_workflow_id FOREIGN KEY (workflow_id) REFERENCES workflows (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS provider_models (
  id INT AUTO_INCREMENT PRIMARY KEY,
  provider_id INT NOT NULL,
  model_name VARCHAR(128) NOT NULL,
  label VARCHAR(128) NOT NULL,
  model_type VARCHAR(32) NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_provider_model (provider_id, model_name, model_type),
  KEY idx_provider_models_provider_id (provider_id),
  CONSTRAINT fk_provider_models_provider_id FOREIGN KEY (provider_id) REFERENCES model_providers (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS workflow_edges (
  id VARCHAR(64) PRIMARY KEY,
  workflow_id VARCHAR(36) NOT NULL,
  source_node_id VARCHAR(64) NOT NULL,
  target_node_id VARCHAR(64) NOT NULL,
  source_handle VARCHAR(64) NOT NULL DEFAULT '',
  target_handle VARCHAR(64) NOT NULL DEFAULT '',
  condition_json JSON NOT NULL,
  KEY idx_workflow_edges_workflow_id (workflow_id),
  CONSTRAINT fk_workflow_edges_workflow_id FOREIGN KEY (workflow_id) REFERENCES workflows (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS workflow_runs (
  id VARCHAR(36) PRIMARY KEY,
  workflow_id VARCHAR(36) NOT NULL,
  input_json JSON NOT NULL,
  output_json JSON NOT NULL,
  status VARCHAR(20) NOT NULL,
  error_message TEXT NOT NULL,
  started_at DATETIME NOT NULL,
  finished_at DATETIME NULL,
  KEY idx_workflow_runs_workflow_id (workflow_id),
  CONSTRAINT fk_workflow_runs_workflow_id FOREIGN KEY (workflow_id) REFERENCES workflows (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS workflow_run_steps (
  id INT AUTO_INCREMENT PRIMARY KEY,
  run_id VARCHAR(36) NOT NULL,
  node_id VARCHAR(64) NOT NULL,
  input_json JSON NOT NULL,
  output_json JSON NOT NULL,
  status VARCHAR(20) NOT NULL,
  latency_ms INT NOT NULL DEFAULT 0,
  error_message TEXT NOT NULL,
  KEY idx_workflow_run_steps_run_id (run_id),
  CONSTRAINT fk_workflow_run_steps_run_id FOREIGN KEY (run_id) REFERENCES workflow_runs (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS eval_cases (
  id INT AUTO_INCREMENT PRIMARY KEY,
  dataset_id VARCHAR(36) NOT NULL,
  question TEXT NOT NULL,
  expected_answer TEXT NOT NULL,
  reference_keywords TEXT NOT NULL,
  created_at DATETIME NOT NULL,
  KEY idx_eval_cases_dataset_id (dataset_id),
  CONSTRAINT fk_eval_cases_dataset_id FOREIGN KEY (dataset_id) REFERENCES eval_datasets (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS eval_runs (
  id VARCHAR(36) PRIMARY KEY,
  dataset_id VARCHAR(36) NOT NULL,
  agent_id VARCHAR(36) NOT NULL,
  average_score DOUBLE NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL,
  created_at DATETIME NOT NULL,
  finished_at DATETIME NULL,
  KEY idx_eval_runs_dataset_id (dataset_id),
  KEY idx_eval_runs_agent_id (agent_id),
  CONSTRAINT fk_eval_runs_dataset_id FOREIGN KEY (dataset_id) REFERENCES eval_datasets (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_eval_runs_agent_id FOREIGN KEY (agent_id) REFERENCES agents (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS eval_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  run_id VARCHAR(36) NOT NULL,
  dataset_id VARCHAR(36) NOT NULL,
  case_id INT NOT NULL,
  agent_id VARCHAR(36) NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  score DOUBLE NOT NULL DEFAULT 0,
  reason TEXT NOT NULL,
  created_at DATETIME NOT NULL,
  KEY idx_eval_results_run_id (run_id),
  KEY idx_eval_results_dataset_id (dataset_id),
  KEY idx_eval_results_case_id (case_id),
  KEY idx_eval_results_agent_id (agent_id),
  CONSTRAINT fk_eval_results_run_id FOREIGN KEY (run_id) REFERENCES eval_runs (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_eval_results_dataset_id FOREIGN KEY (dataset_id) REFERENCES eval_datasets (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_eval_results_case_id FOREIGN KEY (case_id) REFERENCES eval_cases (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_eval_results_agent_id FOREIGN KEY (agent_id) REFERENCES agents (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS run_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_id VARCHAR(64) NOT NULL UNIQUE,
  agent_id VARCHAR(36) NOT NULL,
  session_id VARCHAR(64) NOT NULL,
  input_text TEXT NOT NULL,
  output_text TEXT NOT NULL,
  rag_context_json JSON NOT NULL,
  tool_trace_json JSON NOT NULL,
  latency_ms INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL,
  error_message TEXT NULL,
  created_at DATETIME NOT NULL,
  KEY idx_run_logs_request_id (request_id),
  KEY idx_run_logs_agent_id (agent_id),
  KEY idx_run_logs_session_id (session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
