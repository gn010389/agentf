import { useState, useEffect, useRef } from "react";

const TYPE_COLORS = {
  start:      "#38bdf8",
  node_start: "#a78bfa",
  node_end:   "#4ade80",
  done:       "#4ade80",
  error:      "#f43f5e",
};

const TYPE_ICONS = {
  start:      "▶",
  node_start: "⟳",
  node_end:   "✓",
  done:       "★",
  error:      "✗",
};

export default function RunPanel({ log, running, onRun }) {
  const [input, setInput] = useState("Explain how retrieval-augmented generation works and give a practical example.");
  const logRef = useRef(null);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [log]);

  return (
    <div className="run-panel">
      {/* Input area */}
      <div className="run-input-area">
        <div className="run-label">AGENT INPUT</div>
        <textarea
          className="run-textarea"
          value={input}
          onChange={e => setInput(e.target.value)}
          rows={4}
          placeholder="Enter input for the agent..."
          disabled={running}
        />
        <button
          className={`run-btn ${running ? "running" : ""}`}
          onClick={() => onRun(input)}
          disabled={running || !input.trim()}
        >
          {running ? (
            <><span className="spinner" />Running Agent…</>
          ) : (
            <> ▶ Run Agent</>
          )}
        </button>
      </div>

      {/* Execution log */}
      <div className="run-log-header">
        <span>EXECUTION LOG</span>
        <span className="log-count">{log.length} events</span>
      </div>

      <div className="run-log" ref={logRef}>
        {log.length === 0 && (
          <div className="log-empty">
            Run the agent to see execution trace here…
          </div>
        )}

        {log.map((evt, i) => (
          <LogEvent key={i} event={evt} />
        ))}

        {running && (
          <div className="log-streaming">
            <span className="blink">●</span> Waiting for agent…
          </div>
        )}
      </div>

      <style>{`
        .run-panel {
          display: flex; flex-direction: column;
          height: 100%; background: #080c14;
          font-family: 'Syne', sans-serif;
        }
        .run-input-area {
          padding: 20px; border-bottom: 1px solid #1e2d45;
          display: flex; flex-direction: column; gap: 10px;
          flex-shrink: 0;
        }
        .run-label {
          font-family: 'JetBrains Mono', monospace;
          font-size: 9px; font-weight: 700; color: #4a6080; letter-spacing: 2px;
        }
        .run-textarea {
          background: #0d1420; border: 1px solid #1e2d45;
          color: #c8d8f0; border-radius: 8px;
          padding: 12px; font-size: 13px; resize: vertical;
          font-family: 'JetBrains Mono', monospace;
          outline: none; transition: border-color .15s;
          line-height: 1.5;
        }
        .run-textarea:focus { border-color: #38bdf8; }
        .run-btn {
          align-self: flex-start;
          padding: 10px 24px; border-radius: 8px;
          background: linear-gradient(135deg, #38bdf8, #818cf8);
          border: none; color: white; font-size: 13px; font-weight: 700;
          cursor: pointer; transition: all .2s; display: flex; align-items: center; gap: 8px;
          font-family: 'Syne', sans-serif;
        }
        .run-btn:hover:not(:disabled) { opacity: 0.85; transform: translateY(-1px); }
        .run-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
        .run-btn.running { background: linear-gradient(135deg, #1e3a5a, #312e81); }
        .spinner {
          width: 12px; height: 12px; border: 2px solid #ffffff44;
          border-top-color: white; border-radius: 50%;
          animation: spin .7s linear infinite; display: inline-block;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        .run-log-header {
          padding: 10px 20px; border-bottom: 1px solid #1e2d45;
          display: flex; justify-content: space-between; align-items: center;
          font-family: 'JetBrains Mono', monospace; font-size: 9px;
          color: #4a6080; letter-spacing: 2px; flex-shrink: 0;
        }
        .log-count { color: #38bdf8; }

        .run-log {
          flex: 1; overflow-y: auto; padding: 16px 20px;
          display: flex; flex-direction: column; gap: 8px;
        }
        .log-empty { color: #1e3a5a; font-size: 12px; padding: 20px 0; text-align: center; }
        .log-streaming {
          color: #38bdf8; font-size: 11px;
          font-family: 'JetBrains Mono', monospace;
          display: flex; align-items: center; gap: 8px;
        }
        @keyframes blink { 0%,100%{opacity:0;} 50%{opacity:1;} }
        .blink { animation: blink 1s infinite; }
      `}</style>
    </div>
  );
}

function LogEvent({ event }) {
  const [expanded, setExpanded] = useState(event.type === "done");
  const color = TYPE_COLORS[event.type] || "#4a6080";
  const icon  = TYPE_ICONS[event.type]  || "·";

  return (
    <div className="log-event" style={{ "--ec": color }}>
      <div className="le-header" onClick={() => setExpanded(x => !x)}>
        <span className="le-icon">{icon}</span>
        <span className="le-type">{event.type}</span>
        {event.label && <span className="le-label">{event.label}</span>}
        {event.node_type && <span className="le-badge">{event.node_type}</span>}
        {(event.output || event.final_output || event.message) && (
          <span className="le-expand">{expanded ? "▲" : "▼"}</span>
        )}
      </div>

      {expanded && (event.output || event.final_output || event.message || event.session) && (
        <div className="le-body">
          <pre>{event.output || event.final_output || event.message || `Session: ${event.session}`}</pre>
        </div>
      )}

      <style>{`
        .log-event {
          border: 1px solid color-mix(in srgb, var(--ec) 20%, transparent);
          border-radius: 8px; overflow: hidden;
          background: color-mix(in srgb, var(--ec) 4%, #080c14);
        }
        .le-header {
          display: flex; align-items: center; gap: 8px;
          padding: 8px 12px; cursor: pointer;
          transition: background .1s;
        }
        .le-header:hover { background: color-mix(in srgb, var(--ec) 8%, transparent); }
        .le-icon { color: var(--ec); font-size: 11px; }
        .le-type {
          font-family: 'JetBrains Mono', monospace;
          font-size: 10px; color: var(--ec); font-weight: 700;
          letter-spacing: 1px;
        }
        .le-label { font-size: 12px; color: #c8d8f0; font-weight: 600; }
        .le-badge {
          font-family: 'JetBrains Mono', monospace;
          font-size: 9px; background: #1e2d45; color: #4a6080;
          padding: 1px 6px; border-radius: 4px;
        }
        .le-expand { margin-left: auto; color: #4a6080; font-size: 9px; }
        .le-body {
          border-top: 1px solid color-mix(in srgb, var(--ec) 15%, transparent);
          padding: 10px 12px;
        }
        .le-body pre {
          font-family: 'JetBrains Mono', monospace;
          font-size: 11px; color: #c8d8f0; white-space: pre-wrap;
          word-break: break-word; line-height: 1.6; margin: 0;
        }
      `}</style>
    </div>
  );
}
