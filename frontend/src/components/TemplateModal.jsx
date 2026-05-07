import { useState, useEffect } from "react";

const BUILTIN = [
  {
    id: "rag", name: "RAG Pipeline",
    description: "Retrieval-Augmented Generation with semantic search",
    tags: ["retrieval", "search", "llm"],
    color: "#38bdf8",
    nodes: [
      { id: "n1", type: "input",  label: "User Query" },
      { id: "n2", type: "tool",   label: "Vector Search",    tool_name: "vector_search" },
      { id: "n3", type: "llm",    label: "Answer Generator", prompt: "Answer using retrieved context. Be concise and accurate." },
      { id: "n4", type: "output", label: "Final Answer" },
    ],
    edges: [
      { source: "n1", target: "n2" },
      { source: "n2", target: "n3" },
      { source: "n3", target: "n4" },
    ]
  },
  {
    id: "router", name: "Conditional Router",
    description: "Routes queries to specialized LLM agents",
    tags: ["routing", "conditional", "multi-agent"],
    color: "#facc15",
    nodes: [
      { id: "n1", type: "input",     label: "Input" },
      { id: "n2", type: "condition", label: "Is Technical?", condition: "code" },
      { id: "n3", type: "llm",       label: "Code Agent",    prompt: "You are a coding expert. Help with code problems." },
      { id: "n4", type: "llm",       label: "General Agent", prompt: "You are a helpful general assistant." },
      { id: "n5", type: "output",    label: "Response" },
    ],
    edges: [
      { source: "n1", target: "n2" },
      { source: "n2", target: "n3", condition_value: "true" },
      { source: "n2", target: "n4", condition_value: "false" },
      { source: "n3", target: "n5" },
      { source: "n4", target: "n5" },
    ]
  },
  {
    id: "chain", name: "Multi-Step Chain",
    description: "Plan → Execute → Summarize pipeline",
    tags: ["chain", "sequential", "planning"],
    color: "#a78bfa",
    nodes: [
      { id: "n1", type: "input",  label: "Task Input" },
      { id: "n2", type: "llm",    label: "Planner",    prompt: "Break this task into clear steps." },
      { id: "n3", type: "llm",    label: "Executor",   prompt: "Execute each step thoroughly." },
      { id: "n4", type: "llm",    label: "Summarizer", prompt: "Provide a clear, concise summary." },
      { id: "n5", type: "output", label: "Final Result" },
    ],
    edges: [
      { source: "n1", target: "n2" },
      { source: "n2", target: "n3" },
      { source: "n3", target: "n4" },
      { source: "n4", target: "n5" },
    ]
  },
  {
    id: "react", name: "ReAct Agent",
    description: "Reason + Act loop with tool use",
    tags: ["react", "tools", "reasoning"],
    color: "#fb923c",
    nodes: [
      { id: "n1", type: "input",  label: "Query" },
      { id: "n2", type: "llm",    label: "Reasoner",   prompt: "Think step by step. Decide if you need to use a tool." },
      { id: "n3", type: "tool",   label: "Web Search",  tool_name: "web_search" },
      { id: "n4", type: "llm",    label: "Synthesizer", prompt: "Synthesize tool results into a final answer." },
      { id: "n5", type: "output", label: "Answer" },
    ],
    edges: [
      { source: "n1", target: "n2" },
      { source: "n2", target: "n3" },
      { source: "n3", target: "n4" },
      { source: "n4", target: "n5" },
    ]
  },
  {
    id: "extraction", name: "Data Extractor",
    description: "Extract structured data from unstructured text",
    tags: ["extraction", "structured", "json"],
    color: "#4ade80",
    nodes: [
      { id: "n1", type: "input",  label: "Raw Text" },
      { id: "n2", type: "llm",    label: "Cleaner",    prompt: "Clean and normalize the input text." },
      { id: "n3", type: "llm",    label: "Extractor",  prompt: "Extract key entities and return as JSON." },
      { id: "n4", type: "tool",   label: "Validator",  tool_name: "code_exec" },
      { id: "n5", type: "output", label: "Structured Data" },
    ],
    edges: [
      { source: "n1", target: "n2" },
      { source: "n2", target: "n3" },
      { source: "n3", target: "n4" },
      { source: "n4", target: "n5" },
    ]
  },
  {
    id: "simple", name: "Simple Chat",
    description: "Minimal single-turn LLM agent",
    tags: ["basic", "chat"],
    color: "#38bdf8",
    nodes: [
      { id: "n1", type: "input",  label: "User Message" },
      { id: "n2", type: "llm",    label: "Assistant",   prompt: "You are a helpful AI assistant." },
      { id: "n3", type: "output", label: "Response" },
    ],
    edges: [
      { source: "n1", target: "n2" },
      { source: "n2", target: "n3" },
    ]
  },
];

export default function TemplateModal({ onSelect, onClose }) {
  const [search, setSearch] = useState("");
  const filtered = BUILTIN.filter(t =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.tags.some(tag => tag.includes(search.toLowerCase()))
  );

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>Agent Templates</h2>
            <p>Start with a pre-built graph pattern</p>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <input
          className="modal-search"
          placeholder="Search templates…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          autoFocus
        />

        <div className="template-grid">
          {filtered.map(t => (
            <div key={t.id} className="template-card" style={{ "--tc": t.color }}
              onClick={() => onSelect(t)}>
              <div className="tc-bar" />
              <div className="tc-name">{t.name}</div>
              <div className="tc-desc">{t.description}</div>
              <div className="tc-tags">
                {t.tags.map(tag => <span key={tag} className="tc-tag">{tag}</span>)}
              </div>
              <div className="tc-meta">
                {t.nodes.length} nodes · {t.edges.length} edges
              </div>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        .modal-overlay {
          position: fixed; inset: 0; background: #000000aa;
          display: flex; align-items: center; justify-content: center;
          z-index: 100; backdrop-filter: blur(4px);
        }
        .modal {
          background: #0d1420; border: 1px solid #1e2d45;
          border-radius: 16px; width: 720px; max-width: 95vw;
          max-height: 85vh; display: flex; flex-direction: column;
          overflow: hidden; box-shadow: 0 24px 80px #000;
        }
        .modal-header {
          display: flex; align-items: flex-start; justify-content: space-between;
          padding: 24px 24px 16px;
        }
        .modal-header h2 {
          font-family: 'Syne', sans-serif; font-size: 20px; font-weight: 800;
          color: #c8d8f0;
        }
        .modal-header p { font-size: 12px; color: #4a6080; margin-top: 2px; }
        .modal-close {
          background: none; border: none; color: #4a6080;
          cursor: pointer; font-size: 16px; padding: 4px 8px;
        }
        .modal-close:hover { color: #f43f5e; }
        .modal-search {
          margin: 0 24px 16px;
          background: #080c14; border: 1px solid #1e2d45;
          color: #c8d8f0; border-radius: 8px; padding: 10px 14px;
          font-size: 13px; font-family: 'JetBrains Mono', monospace;
          outline: none; transition: border-color .15s;
        }
        .modal-search:focus { border-color: #38bdf8; }
        .template-grid {
          display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;
          padding: 0 24px 24px; overflow-y: auto;
        }
        .template-card {
          position: relative; overflow: hidden;
          background: #080c14;
          border: 1px solid color-mix(in srgb, var(--tc) 20%, #1e2d45);
          border-radius: 10px; padding: 16px 14px 12px;
          cursor: pointer; transition: all .18s;
        }
        .template-card:hover {
          border-color: var(--tc);
          background: color-mix(in srgb, var(--tc) 6%, #080c14);
          transform: translateY(-2px);
          box-shadow: 0 8px 24px color-mix(in srgb, var(--tc) 15%, transparent);
        }
        .tc-bar {
          position: absolute; top: 0; left: 0; right: 0; height: 3px;
          background: var(--tc);
        }
        .tc-name { font-size: 13px; font-weight: 800; color: #c8d8f0; margin-bottom: 6px; }
        .tc-desc { font-size: 11px; color: #4a6080; line-height: 1.5; margin-bottom: 10px; }
        .tc-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 10px; }
        .tc-tag {
          font-family: 'JetBrains Mono', monospace; font-size: 9px;
          padding: 2px 7px; border-radius: 20px;
          background: color-mix(in srgb, var(--tc) 12%, transparent);
          color: var(--tc); border: 1px solid color-mix(in srgb, var(--tc) 25%, transparent);
        }
        .tc-meta {
          font-family: 'JetBrains Mono', monospace; font-size: 9px; color: #1e3a5a;
        }
      `}</style>
    </div>
  );
}
