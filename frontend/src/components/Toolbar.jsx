export default function Toolbar({ graphName, onNameChange, onSave, onTemplates, onClear, activeTab, onTabChange, running }) {
  return (
    <header className="toolbar">
      <div className="tb-brand">
        <span className="tb-logo">⬡</span>
        <span className="tb-title">AgentForge</span>
      </div>

      <div className="tb-name-wrap">
        <input
          className="tb-name"
          value={graphName}
          onChange={e => onNameChange(e.target.value)}
          placeholder="Agent name…"
        />
      </div>

      <div className="tb-tabs">
        <button
          className={`tb-tab ${activeTab === "canvas" ? "active" : ""}`}
          onClick={() => onTabChange("canvas")}
        >
          ◈ Canvas
        </button>
        <button
          className={`tb-tab ${activeTab === "run" ? "active" : ""} ${running ? "running-tab" : ""}`}
          onClick={() => onTabChange("run")}
        >
          {running ? "⟳ Running" : "▶ Run"}
        </button>
      </div>

      <div className="tb-actions">
        <button className="tb-btn" onClick={onTemplates}>⊞ Templates</button>
        <button className="tb-btn tb-btn-ghost" onClick={onClear}>✕ Clear</button>
        <button className="tb-btn tb-btn-primary" onClick={onSave}>↑ Save</button>
      </div>

      <style>{`
        .toolbar {
          display: flex; align-items: center; gap: 16px;
          padding: 0 20px; height: 52px;
          background: #0d1420;
          border-bottom: 1px solid #1e2d45;
          flex-shrink: 0;
        }
        .tb-brand { display: flex; align-items: center; gap: 8px; }
        .tb-logo { font-size: 20px; color: #38bdf8; }
        .tb-title {
          font-family: 'Syne', sans-serif; font-size: 15px; font-weight: 800;
          background: linear-gradient(90deg, #38bdf8, #818cf8);
          -webkit-background-clip: text; -webkit-text-fill-color: transparent;
          white-space: nowrap;
        }
        .tb-name-wrap { flex: 1; max-width: 240px; }
        .tb-name {
          width: 100%; background: #080c14; border: 1px solid #1e2d45;
          color: #c8d8f0; border-radius: 6px; padding: 6px 12px;
          font-size: 13px; font-family: 'Syne', sans-serif; font-weight: 600;
          outline: none; transition: border-color .15s;
        }
        .tb-name:focus { border-color: #38bdf8; }

        .tb-tabs { display: flex; gap: 2px; background: #080c14; border-radius: 8px; padding: 3px; }
        .tb-tab {
          padding: 5px 14px; border-radius: 6px; border: none;
          background: none; color: #4a6080; font-size: 12px;
          font-weight: 700; cursor: pointer; font-family: 'Syne', sans-serif;
          transition: all .15s; white-space: nowrap;
        }
        .tb-tab.active { background: #1e2d45; color: #c8d8f0; }
        .tb-tab.running-tab { color: #a78bfa; animation: glow-pulse 1s ease-in-out infinite alternate; }
        @keyframes glow-pulse { to { text-shadow: 0 0 8px #a78bfa; } }

        .tb-actions { display: flex; gap: 8px; margin-left: auto; }
        .tb-btn {
          padding: 6px 14px; border-radius: 6px; border: 1px solid #1e2d45;
          background: #0d1420; color: #c8d8f0; font-size: 12px;
          font-weight: 700; cursor: pointer; font-family: 'Syne', sans-serif;
          transition: all .15s; white-space: nowrap;
        }
        .tb-btn:hover { border-color: #38bdf8; color: #38bdf8; }
        .tb-btn-ghost { color: #4a6080; }
        .tb-btn-ghost:hover { border-color: #f43f5e44; color: #f43f5e; }
        .tb-btn-primary {
          background: linear-gradient(135deg, #0f2a3d, #1a1a4a);
          border-color: #38bdf844; color: #38bdf8;
        }
        .tb-btn-primary:hover { background: linear-gradient(135deg, #38bdf8, #818cf8); color: white; }
      `}</style>
    </header>
  );
}
