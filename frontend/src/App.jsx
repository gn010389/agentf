import { useState, useRef, useCallback, useEffect } from "react";
import GraphCanvas from "./components/GraphCanvas";
import NodePanel from "./components/NodePanel";
import RunPanel from "./components/RunPanel";
import Toolbar from "./components/Toolbar";
import TemplateModal from "./components/TemplateModal";
import { generateId } from "./utils";

const API = "http://localhost:8000";

const DEFAULT_GRAPH = {
  name: "My Agent",
  nodes: [
    { id: "n1", type: "input",  label: "User Input",  x: 80,  y: 220, prompt: "", model: "claude-3-5-sonnet", temperature: 0.7 },
    { id: "n2", type: "llm",   label: "LLM Agent",   x: 340, y: 220, prompt: "You are a helpful assistant.", model: "claude-3-5-sonnet", temperature: 0.7 },
    { id: "n3", type: "output", label: "Output",      x: 620, y: 220, prompt: "", model: "claude-3-5-sonnet", temperature: 0.7 },
  ],
  edges: [
    { id: "e1", source: "n1", target: "n2" },
    { id: "e2", source: "n2", target: "n3" },
  ],
};

export default function App() {
  const [graph, setGraph] = useState(DEFAULT_GRAPH);
  const [selectedNode, setSelectedNode] = useState(null);
  const [runLog, setRunLog] = useState([]);
  const [running, setRunning] = useState(false);
  const [activeNodes, setActiveNodes] = useState(new Set());
  const [completedNodes, setCompletedNodes] = useState(new Set());
  const [showTemplates, setShowTemplates] = useState(false);
  const [graphName, setGraphName] = useState("My Agent");
  const [draggingType, setDraggingType] = useState(null);
  const [connectingFrom, setConnectingFrom] = useState(null);
  const [savedGraphs, setSavedGraphs] = useState([]);
  const [activeTab, setActiveTab] = useState("canvas"); // canvas | run

  const canvasRef = useRef(null);

  // ── Node ops ───────────────────────────────────────────────────────────────

  const addNode = useCallback((type, x, y) => {
    const labels = { input: "Input", output: "Output", llm: "LLM Agent", tool: "Tool", condition: "Condition" };
    const node = {
      id: generateId(),
      type,
      label: labels[type] || type,
      x, y,
      prompt: type === "llm" ? "You are a helpful assistant." : "",
      tool_name: type === "tool" ? "web_search" : undefined,
      condition: type === "condition" ? "keyword" : undefined,
      model: "claude-3-5-sonnet",
      temperature: 0.7,
    };
    setGraph(g => ({ ...g, nodes: [...g.nodes, node] }));
    return node.id;
  }, []);

  const updateNode = useCallback((id, patch) => {
    setGraph(g => ({
      ...g,
      nodes: g.nodes.map(n => n.id === id ? { ...n, ...patch } : n),
    }));
    setSelectedNode(s => s?.id === id ? { ...s, ...patch } : s);
  }, []);

  const deleteNode = useCallback((id) => {
    setGraph(g => ({
      ...g,
      nodes: g.nodes.filter(n => n.id !== id),
      edges: g.edges.filter(e => e.source !== id && e.target !== id),
    }));
    setSelectedNode(s => s?.id === id ? null : s);
  }, []);

  const addEdge = useCallback((source, target) => {
    if (source === target) return;
    const exists = graph.edges.some(e => e.source === source && e.target === target);
    if (exists) return;
    setGraph(g => ({ ...g, edges: [...g.edges, { id: generateId(), source, target }] }));
  }, [graph.edges]);

  const deleteEdge = useCallback((id) => {
    setGraph(g => ({ ...g, edges: g.edges.filter(e => e.id !== id) }));
  }, []);

  // ── Drag-drop from palette ─────────────────────────────────────────────────

  const handleCanvasDrop = useCallback((e) => {
    e.preventDefault();
    if (!draggingType) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    addNode(draggingType, e.clientX - rect.left - 60, e.clientY - rect.top - 30);
    setDraggingType(null);
  }, [draggingType, addNode]);

  // ── Run agent ──────────────────────────────────────────────────────────────

  const runAgent = useCallback(async (inputText) => {
    setRunLog([]);
    setActiveNodes(new Set());
    setCompletedNodes(new Set());
    setRunning(true);
    setActiveTab("run");

    const payload = {
      graph: {
        name: graph.name,
        nodes: graph.nodes.map(({ id, type, label, prompt, tool_name, condition, model, temperature }) =>
          ({ id, type, label, prompt, tool_name, condition, model, temperature })
        ),
        edges: graph.edges.map(({ source, target, condition_value }) => ({ source, target, condition_value })),
      },
      input_text: inputText,
    };

    try {
      const res = await fetch(`${API}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value);
        const lines = text.split("\n").filter(l => l.startsWith("data: "));
        for (const line of lines) {
          try {
            const event = JSON.parse(line.slice(6));
            setRunLog(prev => [...prev, event]);

            if (event.type === "node_start") {
              setActiveNodes(prev => new Set([...prev, event.node_id]));
            }
            if (event.type === "node_end") {
              setActiveNodes(prev => { const s = new Set(prev); s.delete(event.node_id); return s; });
              setCompletedNodes(prev => new Set([...prev, event.node_id]));
            }
          } catch {}
        }
      }
    } catch (err) {
      setRunLog(prev => [...prev, { type: "error", message: err.message }]);
    }

    setRunning(false);
    setActiveNodes(new Set());
  }, [graph]);

  // ── Save/load ──────────────────────────────────────────────────────────────

  const saveGraph = async () => {
    try {
      const res = await fetch(`${API}/graphs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...graph, name: graphName }),
      });
      const data = await res.json();
      alert(`Saved! ID: ${data.id}`);
    } catch {
      alert("Backend not running — graph saved locally only.");
    }
  };

  const loadTemplate = (tpl) => {
    const nodes = tpl.nodes.map((n, i) => ({
      ...n,
      x: 80 + i * 260,
      y: 200,
      model: "claude-3-5-sonnet",
      temperature: 0.7,
    }));
    const edges = tpl.edges.map(e => ({ ...e, id: generateId() }));
    setGraph({ name: tpl.name, nodes, edges });
    setGraphName(tpl.name);
    setShowTemplates(false);
  };

  return (
    <div className="app">
      <Toolbar
        graphName={graphName}
        onNameChange={setGraphName}
        onSave={saveGraph}
        onTemplates={() => setShowTemplates(true)}
        onClear={() => { setGraph({ name: graphName, nodes: [], edges: [] }); setSelectedNode(null); }}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        running={running}
      />

      <div className="workspace">
        {/* Left: Node palette */}
        <NodePalette onDragStart={setDraggingType} onAddNode={addNode} />

        {/* Center: Canvas or Run */}
        <main className="main-area">
          {activeTab === "canvas" ? (
            <GraphCanvas
              ref={canvasRef}
              graph={graph}
              selectedNode={selectedNode}
              activeNodes={activeNodes}
              completedNodes={completedNodes}
              onSelectNode={setSelectedNode}
              onUpdateNode={updateNode}
              onDeleteNode={deleteNode}
              onAddEdge={addEdge}
              onDeleteEdge={deleteEdge}
              onDrop={handleCanvasDrop}
              connectingFrom={connectingFrom}
              setConnectingFrom={setConnectingFrom}
            />
          ) : (
            <RunPanel
              log={runLog}
              running={running}
              onRun={runAgent}
            />
          )}
        </main>

        {/* Right: Selected node config */}
        {selectedNode && (
          <NodePanel
            node={selectedNode}
            onChange={(patch) => updateNode(selectedNode.id, patch)}
            onDelete={() => deleteNode(selectedNode.id)}
            onClose={() => setSelectedNode(null)}
          />
        )}
      </div>

      {showTemplates && (
        <TemplateModal
          onSelect={loadTemplate}
          onClose={() => setShowTemplates(false)}
          apiBase={API}
        />
      )}

      <style>{STYLES}</style>
    </div>
  );
}

// ── Node Palette (sidebar) ─────────────────────────────────────────────────

const NODE_TYPES = [
  { type: "input",     label: "Input",     icon: "⬇", color: "#22d3ee", desc: "Entry point for user data" },
  { type: "llm",      label: "LLM",       icon: "🧠", color: "#a78bfa", desc: "Language model step" },
  { type: "tool",     label: "Tool",      icon: "🔧", color: "#fb923c", desc: "External tool / API call" },
  { type: "condition",label: "Condition", icon: "◆",  color: "#facc15", desc: "Branch on true/false" },
  { type: "output",   label: "Output",    icon: "⬆", color: "#4ade80", desc: "Final response node" },
];

function NodePalette({ onDragStart, onAddNode }) {
  return (
    <aside className="palette">
      <div className="palette-title">NODES</div>
      {NODE_TYPES.map(nt => (
        <div
          key={nt.type}
          className="palette-item"
          style={{ "--nc": nt.color }}
          draggable
          onDragStart={() => onDragStart(nt.type)}
          onClick={() => onAddNode(nt.type, 200 + Math.random() * 200, 150 + Math.random() * 200)}
          title={nt.desc}
        >
          <span className="pi-icon">{nt.icon}</span>
          <div>
            <div className="pi-label">{nt.label}</div>
            <div className="pi-desc">{nt.desc}</div>
          </div>
        </div>
      ))}

      <div className="palette-title" style={{ marginTop: 24 }}>TOOLS</div>
      {["web_search", "vector_db", "code_exec", "calculator", "file_read"].map(t => (
        <div key={t} className="tool-chip">{t}</div>
      ))}
    </aside>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────

const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700&family=Syne:wght@400;600;800&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg:       #080c14;
    --surface:  #0d1420;
    --border:   #1e2d45;
    --text:     #c8d8f0;
    --muted:    #4a6080;
    --accent:   #38bdf8;
    --danger:   #f43f5e;
    --success:  #22c55e;
  }

  body { background: var(--bg); color: var(--text); font-family: 'Syne', sans-serif; overflow: hidden; }

  .app { display: flex; flex-direction: column; height: 100vh; }

  .workspace { display: flex; flex: 1; overflow: hidden; }

  .main-area { flex: 1; position: relative; overflow: hidden; }

  /* Palette */
  .palette {
    width: 180px; min-width: 180px;
    background: var(--surface);
    border-right: 1px solid var(--border);
    padding: 12px 8px;
    overflow-y: auto;
    display: flex; flex-direction: column; gap: 6px;
  }
  .palette-title {
    font-family: 'JetBrains Mono', monospace;
    font-size: 9px; font-weight: 700;
    color: var(--muted); letter-spacing: 2px;
    padding: 4px 8px 2px;
  }
  .palette-item {
    display: flex; align-items: center; gap: 8px;
    padding: 8px 10px; border-radius: 8px;
    border: 1px solid color-mix(in srgb, var(--nc) 30%, transparent);
    background: color-mix(in srgb, var(--nc) 6%, transparent);
    cursor: grab; transition: all .15s;
    user-select: none;
  }
  .palette-item:hover {
    border-color: var(--nc);
    background: color-mix(in srgb, var(--nc) 15%, transparent);
    transform: translateX(2px);
  }
  .pi-icon { font-size: 16px; }
  .pi-label { font-size: 12px; font-weight: 700; color: var(--nc); }
  .pi-desc  { font-size: 9px; color: var(--muted); margin-top: 1px; }

  .tool-chip {
    font-family: 'JetBrains Mono', monospace;
    font-size: 9px; padding: 4px 8px;
    background: #111827; border: 1px solid var(--border);
    border-radius: 4px; color: var(--muted);
    cursor: default;
  }
`;
