const MODELS = [
  "claude-3-5-sonnet",
  "claude-3-haiku",
  "gpt-4o",
  "gpt-4o-mini",
  "llama-3.1-70b",
  "mistral-large",
];

const TOOLS = ["web_search", "vector_search", "code_exec", "calculator", "file_read", "sql_query", "send_email"];

const NODE_COLORS = {
  input: "#22d3ee", output: "#4ade80", llm: "#a78bfa", tool: "#fb923c", condition: "#facc15",
};

export default function NodePanel({ node, onChange, onDelete, onClose }) {
  const nc = NODE_COLORS[node.type] || "#888";

  return (
    <aside className="node-panel">
      <div className="np-header">
        <div className="np-type-badge" style={{ background: `${nc}22`, color: nc, border: `1px solid ${nc}44` }}>
          {node.type.toUpperCase()}
        </div>
        <button className="np-close" onClick={onClose}>✕</button>
      </div>

      <div className="np-field">
        <label>Label</label>
        <input
          value={node.label}
          onChange={e => onChange({ label: e.target.value })}
          placeholder="Node label"
        />
      </div>

      {node.type === "llm" && (
        <>
          <div className="np-field">
            <label>System Prompt</label>
            <textarea
              rows={5}
              value={node.prompt || ""}
              onChange={e => onChange({ prompt: e.target.value })}
              placeholder="You are a helpful assistant..."
            />
          </div>

          <div className="np-field">
            <label>Model</label>
            <select value={node.model || "claude-3-5-sonnet"} onChange={e => onChange({ model: e.target.value })}>
              {MODELS.map(m => <option key={m}>{m}</option>)}
            </select>
          </div>

          <div className="np-field">
            <label>Temperature — {node.temperature ?? 0.7}</label>
            <input
              type="range" min={0} max={1} step={0.05}
              value={node.temperature ?? 0.7}
              onChange={e => onChange({ temperature: parseFloat(e.target.value) })}
            />
          </div>
        </>
      )}

      {node.type === "tool" && (
        <>
          <div className="np-field">
            <label>Tool</label>
            <select value={node.tool_name || "web_search"} onChange={e => onChange({ tool_name: e.target.value })}>
              {TOOLS.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="np-field">
            <label>Description</label>
            <textarea
              rows={3}
              value={node.prompt || ""}
              onChange={e => onChange({ prompt: e.target.value })}
              placeholder="What this tool does..."
            />
          </div>
        </>
      )}

      {node.type === "condition" && (
        <div className="np-field">
          <label>Keyword to match (→ true)</label>
          <input
            value={node.condition || ""}
            onChange={e => onChange({ condition: e.target.value })}
            placeholder="e.g. code, urgent, error"
          />
          <div className="np-hint">
            If the keyword appears in context → <span style={{ color: "#4ade80" }}>true</span> branch<br/>
            Otherwise → <span style={{ color: "#f43f5e" }}>false</span> branch
          </div>
        </div>
      )}

      {node.type === "input" && (
        <div className="np-field">
          <label>Input description</label>
          <textarea
            rows={3}
            value={node.prompt || ""}
            onChange={e => onChange({ prompt: e.target.value })}
            placeholder="Describe expected input..."
          />
        </div>
      )}

      {node.type === "output" && (
        <div className="np-field">
          <label>Output format</label>
          <textarea
            rows={3}
            value={node.prompt || ""}
            onChange={e => onChange({ prompt: e.target.value })}
            placeholder="Describe expected output format..."
          />
        </div>
      )}

      <div className="np-field" style={{ marginTop: "auto" }}>
        <div className="np-id">ID: <code>{node.id}</code></div>
        <button className="btn-delete" onClick={onDelete}>🗑 Delete Node</button>
      </div>

      <style>{`
        .node-panel {
          width: 260px; min-width: 260px;
          background: #0d1420;
          border-left: 1px solid #1e2d45;
          display: flex; flex-direction: column; gap: 16px;
          padding: 16px;
          overflow-y: auto;
          font-family: 'Syne', sans-serif;
        }
        .np-header { display: flex; align-items: center; justify-content: space-between; }
        .np-type-badge {
          font-family: 'JetBrains Mono', monospace;
          font-size: 10px; font-weight: 700; letter-spacing: 2px;
          padding: 3px 10px; border-radius: 20px;
        }
        .np-close {
          background: none; border: none; color: #4a6080;
          cursor: pointer; font-size: 14px; padding: 4px 8px;
          border-radius: 4px; transition: color .15s;
        }
        .np-close:hover { color: #f43f5e; }
        .np-field { display: flex; flex-direction: column; gap: 6px; }
        .np-field label {
          font-size: 10px; font-weight: 700; color: #4a6080;
          letter-spacing: 1px; text-transform: uppercase;
          font-family: 'JetBrains Mono', monospace;
        }
        .np-field input, .np-field textarea, .np-field select {
          background: #080c14; border: 1px solid #1e2d45;
          color: #c8d8f0; border-radius: 6px;
          padding: 8px 10px; font-size: 12px;
          font-family: 'JetBrains Mono', monospace;
          outline: none; resize: vertical; transition: border-color .15s;
        }
        .np-field input:focus, .np-field textarea:focus, .np-field select:focus {
          border-color: #38bdf8;
        }
        .np-field input[type=range] { padding: 4px 0; cursor: pointer; }
        .np-hint { font-size: 10px; color: #4a6080; line-height: 1.5; }
        .np-id { font-family: 'JetBrains Mono', monospace; font-size: 9px; color: #1e3a5a; margin-bottom: 4px; }
        .np-id code { color: #38bdf8; }
        .btn-delete {
          width: 100%; padding: 8px; border-radius: 6px;
          background: #f43f5e11; border: 1px solid #f43f5e44;
          color: #f43f5e; font-size: 12px; cursor: pointer;
          transition: all .15s; font-family: 'Syne', sans-serif; font-weight: 600;
        }
        .btn-delete:hover { background: #f43f5e22; border-color: #f43f5e; }
      `}</style>
    </aside>
  );
}
