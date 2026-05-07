from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Any, Optional
import json
import asyncio
import uuid
import time

app = FastAPI(title="AI Agent Builder API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Models ────────────────────────────────────────────────────────────────────

class NodeConfig(BaseModel):
    id: str
    type: str          # "llm" | "tool" | "condition" | "input" | "output"
    label: str
    prompt: Optional[str] = None
    tool_name: Optional[str] = None
    condition: Optional[str] = None
    model: Optional[str] = "claude-3-5-sonnet"
    temperature: Optional[float] = 0.7

class EdgeConfig(BaseModel):
    source: str
    target: str
    condition_value: Optional[str] = None   # "true" | "false" | None

class AgentGraph(BaseModel):
    name: str
    nodes: list[NodeConfig]
    edges: list[EdgeConfig]

class RunRequest(BaseModel):
    graph: AgentGraph
    input_text: str
    session_id: Optional[str] = None

# ── In-memory store ───────────────────────────────────────────────────────────

SAVED_GRAPHS: dict[str, AgentGraph] = {}

# ── Helpers ───────────────────────────────────────────────────────────────────

def build_adjacency(graph: AgentGraph):
    adj: dict[str, list[EdgeConfig]] = {n.id: [] for n in graph.nodes}
    for e in graph.edges:
        adj.setdefault(e.source, []).append(e)
    return adj

def find_entry(graph: AgentGraph) -> Optional[str]:
    targets = {e.target for e in graph.edges}
    for n in graph.nodes:
        if n.id not in targets:
            return n.id
    return graph.nodes[0].id if graph.nodes else None

def node_map(graph: AgentGraph) -> dict[str, NodeConfig]:
    return {n.id: n for n in graph.nodes}

async def simulate_llm_call(node: NodeConfig, context: str) -> str:
    """Simulated LLM execution (replace with real Anthropic/OpenAI call)."""
    await asyncio.sleep(0.8)
    prompt = node.prompt or "Process the following:"
    return (
        f"[{node.label}] Processed with model={node.model}, "
        f"temp={node.temperature}.\n"
        f"Prompt: «{prompt}»\n"
        f"Input snippet: «{context[:120]}...»\n"
        f"→ Output: Synthesised response from {node.label}."
    )

async def simulate_tool_call(node: NodeConfig, context: str) -> str:
    await asyncio.sleep(0.4)
    tool = node.tool_name or "generic_tool"
    return f"[Tool:{tool}] executed on input → result data returned."

def evaluate_condition(node: NodeConfig, context: str) -> str:
    """Returns 'true' or 'false' based on simple heuristic."""
    kw = (node.condition or "").lower()
    if kw and kw in context.lower():
        return "true"
    return "true" if len(context) > 50 else "false"

# ── Graph executor (streaming) ────────────────────────────────────────────────

async def execute_graph_stream(graph: AgentGraph, input_text: str):
    adj = build_adjacency(graph)
    nmap = node_map(graph)
    entry = find_entry(graph)

    state = {"input": input_text, "history": []}
    visited: set[str] = set()
    queue = [entry] if entry else []

    def emit(event: dict):
        return f"data: {json.dumps(event)}\n\n"

    yield emit({"type": "start", "session": str(uuid.uuid4()), "graph": graph.name})

    max_steps = 20
    step = 0

    while queue and step < max_steps:
        current_id = queue.pop(0)
        if current_id in visited or current_id not in nmap:
            continue
        visited.add(current_id)
        step += 1

        node = nmap[current_id]
        context = state.get("last_output", input_text)

        yield emit({"type": "node_start", "node_id": node.id, "label": node.label, "node_type": node.type})

        output = ""
        branch = None

        if node.type == "input":
            output = input_text
            await asyncio.sleep(0.2)

        elif node.type == "llm":
            output = await simulate_llm_call(node, context)

        elif node.type == "tool":
            output = await simulate_tool_call(node, context)

        elif node.type == "condition":
            branch = evaluate_condition(node, context)
            output = f"Condition evaluated → {branch}"

        elif node.type == "output":
            output = f"FINAL OUTPUT:\n{context}"
            state["final"] = output
            yield emit({"type": "node_end", "node_id": node.id, "label": node.label, "output": output, "branch": branch})
            yield emit({"type": "done", "final_output": output})
            return

        state["last_output"] = output
        state["history"].append({"node": node.label, "output": output})

        yield emit({"type": "node_end", "node_id": node.id, "label": node.label, "output": output, "branch": branch})

        # Enqueue next nodes
        for edge in adj.get(current_id, []):
            if branch is not None:
                if edge.condition_value == branch or edge.condition_value is None:
                    queue.append(edge.target)
            else:
                queue.append(edge.target)

        await asyncio.sleep(0.05)

    final = state.get("final", state.get("last_output", "Graph execution complete."))
    yield emit({"type": "done", "final_output": final})

# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"status": "ok", "service": "AI Agent Builder"}

@app.post("/graphs")
def save_graph(graph: AgentGraph):
    gid = str(uuid.uuid4())[:8]
    SAVED_GRAPHS[gid] = graph
    return {"id": gid, "name": graph.name}

@app.get("/graphs")
def list_graphs():
    return [{"id": k, "name": v.name, "nodes": len(v.nodes), "edges": len(v.edges)}
            for k, v in SAVED_GRAPHS.items()]

@app.get("/graphs/{graph_id}")
def get_graph(graph_id: str):
    if graph_id not in SAVED_GRAPHS:
        raise HTTPException(404, "Graph not found")
    return SAVED_GRAPHS[graph_id]

@app.post("/run")
async def run_agent(req: RunRequest):
    async def gen():
        async for chunk in execute_graph_stream(req.graph, req.input_text):
            yield chunk
    return StreamingResponse(gen(), media_type="text/event-stream")

@app.get("/templates")
def get_templates():
    return [
        {
            "id": "rag",
            "name": "RAG Pipeline",
            "description": "Retrieval-Augmented Generation with tool lookup",
            "nodes": [
                {"id": "n1", "type": "input",  "label": "User Query",      "prompt": None},
                {"id": "n2", "type": "tool",   "label": "Vector Search",   "tool_name": "vector_search"},
                {"id": "n3", "type": "llm",    "label": "Answer Generator","prompt": "Answer using retrieved context."},
                {"id": "n4", "type": "output", "label": "Final Answer",    "prompt": None},
            ],
            "edges": [
                {"source": "n1", "target": "n2"},
                {"source": "n2", "target": "n3"},
                {"source": "n3", "target": "n4"},
            ]
        },
        {
            "id": "router",
            "name": "Conditional Router",
            "description": "Routes queries to specialized agents",
            "nodes": [
                {"id": "n1", "type": "input",     "label": "Input",         "prompt": None},
                {"id": "n2", "type": "condition", "label": "Is Technical?", "condition": "code"},
                {"id": "n3", "type": "llm",       "label": "Code Agent",    "prompt": "You are a coding expert."},
                {"id": "n4", "type": "llm",       "label": "General Agent", "prompt": "You are a helpful assistant."},
                {"id": "n5", "type": "output",    "label": "Response",      "prompt": None},
            ],
            "edges": [
                {"source": "n1", "target": "n2"},
                {"source": "n2", "target": "n3", "condition_value": "true"},
                {"source": "n2", "target": "n4", "condition_value": "false"},
                {"source": "n3", "target": "n5"},
                {"source": "n4", "target": "n5"},
            ]
        },
        {
            "id": "chain",
            "name": "Multi-Step Chain",
            "description": "Sequential LLM processing pipeline",
            "nodes": [
                {"id": "n1", "type": "input",  "label": "Raw Input",    "prompt": None},
                {"id": "n2", "type": "llm",    "label": "Planner",      "prompt": "Break this task into steps."},
                {"id": "n3", "type": "llm",    "label": "Executor",     "prompt": "Execute the plan step by step."},
                {"id": "n4", "type": "llm",    "label": "Summarizer",   "prompt": "Summarize the results concisely."},
                {"id": "n5", "type": "output", "label": "Final Result", "prompt": None},
            ],
            "edges": [
                {"source": "n1", "target": "n2"},
                {"source": "n2", "target": "n3"},
                {"source": "n3", "target": "n4"},
                {"source": "n4", "target": "n5"},
            ]
        },
    ]
