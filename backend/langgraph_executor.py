"""
langgraph_executor.py
─────────────────────
Converts an AgentGraph definition into a real LangGraph StateGraph
and executes it. Used instead of the simulated executor in main.py
when ANTHROPIC_API_KEY or OPENAI_API_KEY is set.

Usage (in main.py):
    from langgraph_executor import build_and_run
    async for event in build_and_run(graph, input_text): ...
"""

import os
import json
import asyncio
from typing import Any, AsyncGenerator, TypedDict

# ── LangGraph / LangChain imports ─────────────────────────────────────────────
from langgraph.graph import StateGraph, END
from langchain_core.messages import HumanMessage, SystemMessage, AIMessage
from langchain_core.tools import tool

# Conditionally import providers
try:
    from langchain_anthropic import ChatAnthropic
    HAS_ANTHROPIC = bool(os.getenv("ANTHROPIC_API_KEY"))
except ImportError:
    HAS_ANTHROPIC = False

try:
    from langchain_openai import ChatOpenAI
    HAS_OPENAI = bool(os.getenv("OPENAI_API_KEY"))
except ImportError:
    HAS_OPENAI = False


# ── State schema ───────────────────────────────────────────────────────────────

class AgentState(TypedDict):
    input: str
    history: list[dict]
    last_output: str
    events: list[dict]


# ── Tool registry ──────────────────────────────────────────────────────────────

@tool
def web_search(query: str) -> str:
    """Search the web for information."""
    return f"[web_search] Results for '{query}': Found relevant articles and data."

@tool
def vector_search(query: str) -> str:
    """Search a vector database for similar documents."""
    return f"[vector_search] Top matches for '{query}': Document A (0.92), Document B (0.87)"

@tool
def calculator(expression: str) -> str:
    """Evaluate a mathematical expression."""
    try:
        result = eval(expression, {"__builtins__": {}}, {})
        return f"[calculator] {expression} = {result}"
    except Exception as e:
        return f"[calculator] Error: {e}"

@tool
def code_exec(code: str) -> str:
    """Execute Python code in a sandbox."""
    return f"[code_exec] Executed successfully. Output: (sandbox result)"

@tool
def file_read(path: str) -> str:
    """Read contents of a file."""
    return f"[file_read] Contents of {path}: (file contents here)"

TOOL_MAP = {
    "web_search":    web_search,
    "vector_search": vector_search,
    "calculator":    calculator,
    "code_exec":     code_exec,
    "file_read":     file_read,
}


# ── LLM factory ────────────────────────────────────────────────────────────────

def get_llm(model: str, temperature: float):
    if HAS_ANTHROPIC and "claude" in model.lower():
        return ChatAnthropic(model=model, temperature=temperature)
    if HAS_OPENAI:
        return ChatOpenAI(model=model or "gpt-4o-mini", temperature=temperature)
    raise RuntimeError("No LLM provider configured. Set ANTHROPIC_API_KEY or OPENAI_API_KEY.")


# ── Graph builder ──────────────────────────────────────────────────────────────

def build_langgraph(node_configs: list[dict], edge_configs: list[dict]):
    """
    Converts AgentForge node/edge definitions into a LangGraph StateGraph.
    Returns a compiled graph.
    """
    nmap = {n["id"]: n for n in node_configs}
    adj: dict[str, list[dict]] = {n["id"]: [] for n in node_configs}
    for e in edge_configs:
        adj[e["source"]].append(e)

    builder = StateGraph(AgentState)

    # ── Create node functions ────────────────────────────────────────────────

    for node in node_configs:
        nid   = node["id"]
        ntype = node["type"]
        label = node["label"]

        if ntype == "input":
            def make_input_fn(n):
                def input_fn(state: AgentState) -> AgentState:
                    state["last_output"] = state["input"]
                    state["events"].append({"type": "node_end", "node_id": n["id"], "label": n["label"], "output": state["input"]})
                    return state
                return input_fn
            builder.add_node(nid, make_input_fn(node))

        elif ntype == "llm":
            def make_llm_fn(n):
                def llm_fn(state: AgentState) -> AgentState:
                    llm = get_llm(n.get("model", "gpt-4o-mini"), n.get("temperature", 0.7))
                    messages = [
                        SystemMessage(content=n.get("prompt", "You are a helpful assistant.")),
                        HumanMessage(content=state["last_output"]),
                    ]
                    response = llm.invoke(messages)
                    output = response.content
                    state["last_output"] = output
                    state["history"].append({"node": n["label"], "output": output})
                    state["events"].append({"type": "node_end", "node_id": n["id"], "label": n["label"], "output": output})
                    return state
                return llm_fn
            builder.add_node(nid, make_llm_fn(node))

        elif ntype == "tool":
            def make_tool_fn(n):
                def tool_fn(state: AgentState) -> AgentState:
                    tool_name = n.get("tool_name", "web_search")
                    tool_fn_impl = TOOL_MAP.get(tool_name, web_search)
                    result = tool_fn_impl.invoke({"query": state["last_output"][:200]})
                    state["last_output"] = str(result)
                    state["events"].append({"type": "node_end", "node_id": n["id"], "label": n["label"], "output": str(result)})
                    return state
                return tool_fn
            builder.add_node(nid, make_tool_fn(node))

        elif ntype == "condition":
            def make_cond_fn(n):
                def cond_fn(state: AgentState) -> AgentState:
                    keyword = (n.get("condition") or "").lower()
                    branch = "true" if keyword and keyword in state["last_output"].lower() else "false"
                    state["last_output"] = state["last_output"]  # pass through
                    state["_branch"] = branch
                    state["events"].append({"type": "node_end", "node_id": n["id"], "label": n["label"], "output": f"branch={branch}", "branch": branch})
                    return state
                return cond_fn
            builder.add_node(nid, make_cond_fn(node))

        elif ntype == "output":
            def make_output_fn(n):
                def output_fn(state: AgentState) -> AgentState:
                    state["events"].append({"type": "done", "node_id": n["id"], "label": n["label"], "final_output": state["last_output"]})
                    return state
                return output_fn
            builder.add_node(nid, make_output_fn(node))

    # ── Wire edges ───────────────────────────────────────────────────────────

    # Find entry
    all_targets = {e["target"] for e in edge_configs}
    entry = next((n["id"] for n in node_configs if n["id"] not in all_targets), node_configs[0]["id"])
    builder.set_entry_point(entry)

    for nid, edges in adj.items():
        node = nmap[nid]
        if not edges:
            builder.add_edge(nid, END)
            continue

        if node["type"] == "condition":
            def make_router(edges):
                def router(state: AgentState) -> str:
                    branch = state.get("_branch", "false")
                    for e in edges:
                        if e.get("condition_value") == branch:
                            return e["target"]
                    return edges[0]["target"]
                return router
            targets = {e["target"]: e["target"] for e in edges}
            builder.add_conditional_edges(nid, make_router(edges), targets)
        else:
            for edge in edges:
                builder.add_edge(nid, edge["target"])

    return builder.compile()


# ── Public streaming interface ─────────────────────────────────────────────────

async def build_and_run(graph_config, input_text: str) -> AsyncGenerator[str, None]:
    """
    Build a LangGraph from the AgentForge config and stream events.
    Yields SSE-formatted strings.
    """
    import uuid

    def emit(event: dict) -> str:
        return f"data: {json.dumps(event)}\n\n"

    yield emit({"type": "start", "session": str(uuid.uuid4())[:8], "graph": graph_config.name})

    try:
        compiled = build_langgraph(
            [n.model_dump() for n in graph_config.nodes],
            [e.model_dump() for e in graph_config.edges],
        )

        initial_state: AgentState = {
            "input": input_text,
            "history": [],
            "last_output": input_text,
            "events": [],
        }

        # Emit node_start events + run
        for node in graph_config.nodes:
            yield emit({"type": "node_start", "node_id": node.id, "label": node.label, "node_type": node.type})
            await asyncio.sleep(0.05)

        result = await asyncio.to_thread(compiled.invoke, initial_state)

        for event in result.get("events", []):
            yield emit(event)
            await asyncio.sleep(0.1)

        if not any(e.get("type") == "done" for e in result.get("events", [])):
            yield emit({"type": "done", "final_output": result.get("last_output", "Done.")})

    except Exception as e:
        yield emit({"type": "error", "message": str(e)})
        yield emit({"type": "done", "final_output": f"Error: {e}"})
