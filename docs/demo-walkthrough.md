# Demo Walkthrough

Use this script for internal demos or interviews.

## 1. Build an Agent

1. Open `Agents` page.
2. Create agent with:
   - clear system prompt
   - `allow_tools=true`
   - `use_rag=true`
3. Publish the agent.

Expected talking point:

- Published config is versioned and isolated from drafts.

## 2. Enable Tool Capability

1. Go to `Tools` page and confirm `time_tool` and `mock_search_tool` exist.
2. In `Agent Edit`, bind built-in tools to the agent.

Expected talking point:

- Tool schemas and runtime executions are centralized.

## 3. Add Knowledge Base

1. Create a knowledge base.
2. Upload a `txt` or `md` document.
3. Index the document.
4. Bind the knowledge base to the agent.

Expected talking point:

- Upload -> chunk -> embed -> retrieve pipeline is complete.

## 4. Run Playground Chat

1. Ask a tool question: `what time is it`.
2. Ask a retrieval question from uploaded docs.
3. Continue with multi-turn follow-up questions.

Expected talking point:

- Runtime chain combines prompt, history, tools, and RAG context.

## 5. Inspect Logs

1. Open `Logs` page.
2. Inspect one request:
   - user input
   - output
   - rag context
   - tool trace
   - latency and status

Expected talking point:

- Full observability supports debugging and optimization.

## 6. Run Evaluation

1. Create an evaluation dataset with several cases.
2. Run evaluation for the agent.
3. Open results and explain average score and per-case reason.

Expected talking point:

- Baseline quality loop exists for regression checks.

## Suggested Narrative

"This platform separates agent draft and published versions, runs a configurable chat chain with optional RAG and tools, records end-to-end traces, and supports repeatable evaluation to improve quality over time."

