# ⬡ AgentForge — Dynamic AI Agent Builder

A full-stack visual agent builder using **React**, **FastAPI**, and **LangGraph**.
Drag-and-drop nodes onto a canvas, wire them together, and run real AI agents with live streaming execution.

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     React Frontend                      │
│  GraphCanvas (SVG drag+connect) │ RunPanel (SSE stream) │
│  NodePanel (config) │ Toolbar │ TemplateModal           │
└────────────────────────┬────────────────────────────────┘
                         │  HTTP / SSE
┌────────────────────────▼────────────────────────────────┐
│                   FastAPI Backend                       │
│  POST /run  →  LangGraph StateGraph executor           │
│  GET/POST /graphs  →  save/load agent definitions      │
│  GET /templates  →  pre-built patterns                 │
└─────────────────────────────────────────────────────────┘
```

## Node Types

| Type      | Icon | Description                          |
|-----------|------|--------------------------------------|
| Input     | ⬇    | Entry point for user data            |
| LLM       | 🧠   | Language model step (Claude / GPT)   |
| Tool      | 🔧   | External tool / API call             |
| Condition | ◆    | Branch on true/false keyword match   |
| Output    | ⬆    | Final response node                  |

## Built-in Templates

- **RAG Pipeline** — Input → Vector Search → LLM → Output
- **Conditional Router** — Routes to Code Agent or General Agent
- **Multi-Step Chain** — Planner → Executor → Summarizer
- **ReAct Agent** — Reasoner → Tool → Synthesizer
- **Data Extractor** — Clean → Extract → Validate → Output
- **Simple Chat** — Single LLM turn

---

## Quick Start

### 1. Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Optional: set LLM keys for real execution
export ANTHROPIC_API_KEY=sk-ant-...
export OPENAI_API_KEY=sk-...

uvicorn main:app --reload --port 8000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

---

## Using Real LLMs (LangGraph executor)

By default, `main.py` uses a **simulated** executor for demo purposes.
To enable real LLM calls via LangGraph:

1. Set `ANTHROPIC_API_KEY` or `OPENAI_API_KEY`
2. In `main.py`, replace the `execute_graph_stream` import:

```python
# In main.py, replace execute_graph_stream with:
from langgraph_executor import build_and_run

@app.post("/run")
async def run_agent(req: RunRequest):
    async def gen():
        async for chunk in build_and_run(req.graph, req.input_text):
            yield chunk
    return StreamingResponse(gen(), media_type="text/event-stream")
```

---

## API Reference

| Method | Path           | Description                   |
|--------|----------------|-------------------------------|
| POST   | `/run`         | Execute an agent graph (SSE)  |
| POST   | `/graphs`      | Save a graph definition       |
| GET    | `/graphs`      | List saved graphs             |
| GET    | `/graphs/{id}` | Get a specific graph          |
| GET    | `/templates`   | Get built-in templates        |

### Run Request Schema

```json
{
  "graph": {
    "name": "My Agent",
    "nodes": [
      { "id": "n1", "type": "input",  "label": "User Input" },
      { "id": "n2", "type": "llm",    "label": "Agent", "prompt": "...", "model": "claude-3-5-sonnet" },
      { "id": "n3", "type": "output", "label": "Result" }
    ],
    "edges": [
      { "source": "n1", "target": "n2" },
      { "source": "n2", "target": "n3" }
    ]
  },
  "input_text": "What is RAG?"
}
```

### SSE Event Stream

```
data: {"type": "start",      "session": "abc123", "graph": "My Agent"}
data: {"type": "node_start", "node_id": "n1", "label": "User Input", "node_type": "input"}
data: {"type": "node_end",   "node_id": "n1", "label": "User Input", "output": "What is RAG?"}
data: {"type": "node_start", "node_id": "n2", "label": "Agent", "node_type": "llm"}
data: {"type": "node_end",   "node_id": "n2", "label": "Agent", "output": "RAG stands for..."}
data: {"type": "done",       "final_output": "RAG stands for..."}
```

---

## Canvas Controls

| Action           | How                                |
|------------------|------------------------------------|
| Add node         | Drag from left palette OR click it |
| Move node        | Drag the node body                 |
| Connect nodes    | Click the right port (●) then click target node |
| Delete edge      | Click on the edge line             |
| Delete node      | Hover → click ✕ button             |
| Pan canvas       | Drag on empty background           |
| Zoom             | Mouse wheel                        |
| Configure node   | Click any node → right panel opens |

---

## Tech Stack

- **Frontend**: React 18, Vite, pure SVG graph rendering
- **Backend**: FastAPI, LangGraph, LangChain, Pydantic v2
- **Streaming**: Server-Sent Events (SSE)
- **LLM Providers**: Anthropic Claude, OpenAI GPT (via LangChain)
- **Tools**: web_search, vector_search, code_exec, calculator, file_read
