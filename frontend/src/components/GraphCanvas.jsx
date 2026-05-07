import { forwardRef, useRef, useState, useCallback, useEffect } from "react";
import { generateId } from "../utils";

const NODE_COLORS = {
  input:     "#22d3ee",
  output:    "#4ade80",
  llm:       "#a78bfa",
  tool:      "#fb923c",
  condition: "#facc15",
};

const NODE_ICONS = {
  input: "⬇", output: "⬆", llm: "🧠", tool: "🔧", condition: "◆",
};

const GraphCanvas = forwardRef(function GraphCanvas(
  { graph, selectedNode, activeNodes, completedNodes,
    onSelectNode, onUpdateNode, onDeleteNode,
    onAddEdge, onDeleteEdge, onDrop,
    connectingFrom, setConnectingFrom },
  canvasRef
) {
  const svgRef = useRef(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [draggingNode, setDraggingNode] = useState(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef(null);

  const toSVG = useCallback((cx, cy) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (cx - rect.left - pan.x) / zoom,
      y: (cy - rect.top  - pan.y) / zoom,
    };
  }, [pan, zoom]);

  // Zoom
  const handleWheel = useCallback((e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom(z => Math.min(2, Math.max(0.3, z * factor)));
  }, []);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [handleWheel]);

  // Mouse move
  const handleMouseMove = useCallback((e) => {
    const pos = toSVG(e.clientX, e.clientY);
    setMousePos(pos);

    if (isPanning && panStart.current) {
      const dx = e.clientX - panStart.current.x;
      const dy = e.clientY - panStart.current.y;
      setPan({ x: panStart.current.px + dx, y: panStart.current.py + dy });
    }

    if (draggingNode) {
      onUpdateNode(draggingNode.id, {
        x: pos.x - draggingNode.ox,
        y: pos.y - draggingNode.oy,
      });
    }
  }, [isPanning, draggingNode, toSVG, onUpdateNode]);

  const handleMouseUp = useCallback(() => {
    setDraggingNode(null);
    setIsPanning(false);
    panStart.current = null;
  }, []);

  const handleSVGMouseDown = useCallback((e) => {
    if (e.target === svgRef.current || e.target.classList.contains("canvas-bg")) {
      if (connectingFrom) {
        setConnectingFrom(null);
        return;
      }
      onSelectNode(null);
      setIsPanning(true);
      panStart.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
    }
  }, [connectingFrom, onSelectNode, pan, setConnectingFrom]);

  const handleNodeMouseDown = useCallback((e, node) => {
    e.stopPropagation();
    const pos = toSVG(e.clientX, e.clientY);
    if (connectingFrom) {
      onAddEdge(connectingFrom, node.id);
      setConnectingFrom(null);
      return;
    }
    onSelectNode(node);
    setDraggingNode({ id: node.id, ox: pos.x - node.x, oy: pos.y - node.y });
  }, [connectingFrom, toSVG, onAddEdge, onSelectNode, setConnectingFrom]);

  const handlePortClick = useCallback((e, nodeId) => {
    e.stopPropagation();
    setConnectingFrom(nodeId);
  }, [setConnectingFrom]);

  // Drop from palette
  const handleDragOver = (e) => e.preventDefault();
  const handleDrop = (e) => {
    e.preventDefault();
    const pos = toSVG(e.clientX, e.clientY);
    // Patch the drop event with SVG coords
    const synth = { ...e, svgX: pos.x, svgY: pos.y };
    onDrop(synth);
  };

  // Edge path
  const edgePath = (src, tgt) => {
    const sn = graph.nodes.find(n => n.id === src);
    const tn = graph.nodes.find(n => n.id === tgt);
    if (!sn || !tn) return "";
    const x1 = sn.x + 120, y1 = sn.y + 30;
    const x2 = tn.x, y2 = tn.y + 30;
    const cx = (x1 + x2) / 2;
    return `M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}`;
  };

  const ghostPath = () => {
    if (!connectingFrom) return "";
    const sn = graph.nodes.find(n => n.id === connectingFrom);
    if (!sn) return "";
    const x1 = sn.x + 120, y1 = sn.y + 30;
    const cx = (x1 + mousePos.x) / 2;
    return `M${x1},${y1} C${cx},${y1} ${cx},${mousePos.y} ${mousePos.x},${mousePos.y}`;
  };

  return (
    <div
      className="canvas-wrap"
      style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <svg
        ref={(el) => { svgRef.current = el; if (canvasRef) canvasRef.current = el; }}
        width="100%" height="100%"
        style={{ cursor: isPanning ? "grabbing" : connectingFrom ? "crosshair" : "default", display: "block" }}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseDown={handleSVGMouseDown}
      >
        <defs>
          <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"
            patternTransform={`translate(${pan.x % 24},${pan.y % 24})`}>
            <circle cx="12" cy="12" r="0.8" fill="#1e2d45" />
          </pattern>
          <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L0,6 L8,3 z" fill="#38bdf8" opacity="0.6" />
          </marker>
          <marker id="arrow-active" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L0,6 L8,3 z" fill="#a78bfa" />
          </marker>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
          <filter id="glow-strong">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
        </defs>

        {/* Grid background */}
        <rect className="canvas-bg" width="100%" height="100%" fill="url(#grid)" />

        <g transform={`translate(${pan.x},${pan.y}) scale(${zoom})`}>
          {/* Edges */}
          {graph.edges.map(e => {
            const isActive = activeNodes.has(e.source) || activeNodes.has(e.target);
            return (
              <g key={e.id}>
                <path
                  d={edgePath(e.source, e.target)}
                  stroke={isActive ? "#a78bfa" : "#1e3a5a"}
                  strokeWidth={isActive ? 2.5 : 1.5}
                  fill="none"
                  markerEnd={isActive ? "url(#arrow-active)" : "url(#arrow)"}
                  filter={isActive ? "url(#glow)" : undefined}
                  strokeDasharray={isActive ? "6 3" : undefined}
                  style={isActive ? { animation: "dash 0.8s linear infinite" } : undefined}
                />
                {/* Invisible wide hit target for delete */}
                <path
                  d={edgePath(e.source, e.target)}
                  stroke="transparent"
                  strokeWidth={12}
                  fill="none"
                  style={{ cursor: "pointer" }}
                  onClick={() => onDeleteEdge(e.id)}
                />
              </g>
            );
          })}

          {/* Ghost connecting line */}
          {connectingFrom && (
            <path d={ghostPath()} stroke="#38bdf8" strokeWidth={1.5} fill="none"
              strokeDasharray="5 4" opacity={0.7} />
          )}

          {/* Nodes */}
          {graph.nodes.map(node => {
            const nc = NODE_COLORS[node.type] || "#888";
            const isSelected  = selectedNode?.id === node.id;
            const isActive    = activeNodes.has(node.id);
            const isCompleted = completedNodes.has(node.id);

            return (
              <g
                key={node.id}
                transform={`translate(${node.x},${node.y})`}
                style={{ cursor: "grab" }}
                onMouseDown={(e) => handleNodeMouseDown(e, node)}
              >
                {/* Glow aura when active */}
                {isActive && (
                  <rect x={-4} y={-4} width={128} height={68}
                    rx={12} fill={nc} opacity={0.12} filter="url(#glow-strong)"
                    style={{ animation: "pulse 1s ease-in-out infinite alternate" }}
                  />
                )}

                {/* Node body */}
                <rect width={120} height={60} rx={10}
                  fill={isSelected ? `color-mix(in srgb, ${nc} 18%, #0d1420)` : "#0d1420"}
                  stroke={isActive ? nc : isSelected ? nc : isCompleted ? "#22c55e44" : "#1e2d45"}
                  strokeWidth={isActive || isSelected ? 2 : 1}
                  filter={isActive ? "url(#glow)" : undefined}
                />

                {/* Top color bar */}
                <rect width={120} height={4} rx="2" fill={nc} opacity={isCompleted ? 1 : 0.7} />

                {/* Status dot */}
                {isCompleted && (
                  <circle cx={108} cy={16} r={4} fill="#22c55e" filter="url(#glow)" />
                )}
                {isActive && (
                  <circle cx={108} cy={16} r={4} fill={nc} filter="url(#glow)"
                    style={{ animation: "pulse 0.6s ease-in-out infinite alternate" }} />
                )}

                {/* Icon + label */}
                <text x={12} y={26} fontSize={14}>{NODE_ICONS[node.type]}</text>
                <text x={32} y={27} fontSize={11} fontWeight={700}
                  fill={nc} fontFamily="'Syne', sans-serif"
                  style={{ userSelect: "none" }}>
                  {node.label.length > 14 ? node.label.slice(0, 13) + "…" : node.label}
                </text>
                <text x={12} y={44} fontSize={9} fill="#4a6080"
                  fontFamily="'JetBrains Mono', monospace"
                  style={{ userSelect: "none" }}>
                  {node.type.toUpperCase()}
                  {node.type === "llm" ? ` · ${(node.model || "").split("-").slice(-1)}` : ""}
                </text>

                {/* Output port */}
                <circle
                  cx={120} cy={30} r={6}
                  fill={connectingFrom === node.id ? nc : "#0d1420"}
                  stroke={nc} strokeWidth={1.5}
                  style={{ cursor: "crosshair" }}
                  onClick={(e) => handlePortClick(e, node.id)}
                />

                {/* Input port */}
                <circle cx={0} cy={30} r={5} fill="#0d1420" stroke="#1e2d45" strokeWidth={1.5} />

                {/* Delete on hover (shown via CSS) */}
                <g className="node-delete"
                  onClick={(e) => { e.stopPropagation(); onDeleteNode(node.id); }}
                  style={{ cursor: "pointer" }}>
                  <circle cx={112} cy={8} r={6} fill="#f43f5e22" stroke="#f43f5e44" strokeWidth={1} />
                  <text x={112} y={11.5} fontSize={8} textAnchor="middle" fill="#f43f5e">✕</text>
                </g>
              </g>
            );
          })}
        </g>

        {/* Zoom indicator */}
        <text x={16} y={24} fontSize={10} fill="#1e3a5a"
          fontFamily="'JetBrains Mono', monospace">
          {Math.round(zoom * 100)}%
        </text>

        {graph.nodes.length === 0 && (
          <text x="50%" y="48%" textAnchor="middle" fill="#1e3a5a"
            fontSize={14} fontFamily="'Syne', sans-serif">
            Drag nodes from the palette · or load a template
          </text>
        )}
      </svg>

      <style>{`
        @keyframes dash   { to { stroke-dashoffset: -18; } }
        @keyframes pulse  { from { opacity: 0.6; } to { opacity: 1; } }
        .node-delete { opacity: 0; transition: opacity .15s; }
        g:hover .node-delete { opacity: 1; }
      `}</style>
    </div>
  );
});

export default GraphCanvas;
