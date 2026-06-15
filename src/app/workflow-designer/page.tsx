"use client";

import React, { useEffect, useState } from "react";
import { Save, Play, Upload, FileOutput, Settings, GitBranch, RotateCcw, Eye } from "lucide-react";

interface WFNode {
  id: string;
  name: string;
  type: "input" | "process" | "output";
  x: number;
  y: number;
  icon: React.ElementType;
  model?: string;
}

const NODES: WFNode[] = [
  { id: "1", name: "视频流输入", type: "input", x: 60, y: 120, icon: Upload },
  { id: "2", name: "车辆检测", type: "process", x: 300, y: 60, icon: Eye, model: "YOLOv8n v2.1" },
  { id: "3", name: "车牌识别", type: "process", x: 540, y: 20, icon: Eye, model: "CRNN v1.5" },
  { id: "4", name: "类型分类", type: "process", x: 540, y: 150, icon: GitBranch, model: "ResNet50 v2.0" },
  { id: "5", name: "结果输出", type: "output", x: 780, y: 85, icon: FileOutput },
];

const EDGES = [
  { from: "1", to: "2" },
  { from: "2", to: "3", label: "置信度>0.7" },
  { from: "2", to: "4", label: "默认分支" },
  { from: "3", to: "5" },
  { from: "4", to: "5" },
];

export default function WorkflowDesignerPage() {
  const [mounted, setMounted] = useState(false);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [nodeName, setNodeName] = useState("交通监控链路");
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const selected = NODES.find((n) => n.id === selectedNode);

  const getNodeCenter = (id: string) => {
    const n = NODES.find((nd) => nd.id === id)!;
    return { x: n.x + 90, y: n.y + 25 };
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center gap-3">
        <input
          value={nodeName}
          onChange={(e) => setNodeName(e.target.value)}
          className="bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm font-medium w-52 focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
        />
        <button className="px-3 py-2 rounded-lg text-sm bg-[var(--muted)] text-[var(--on-surface)] flex items-center gap-1.5 hover:bg-[var(--surface-container-high)]">
          <Save className="w-4 h-4" /> 保存
        </button>
        <button className="px-3 py-2 rounded-lg text-sm bg-[var(--muted)] text-[var(--on-surface)] flex items-center gap-1.5 hover:bg-[var(--surface-container-high)]">
          <RotateCcw className="w-4 h-4" /> 另存为模板
        </button>
        <div className="flex-1" />
        <button className="px-3 py-2 rounded-lg text-sm bg-[var(--muted)] text-[var(--on-surface)] flex items-center gap-1.5 hover:bg-[var(--surface-container-high)]">
          <Play className="w-4 h-4" /> 测试运行
        </button>
        <button className="px-3 py-2 rounded-lg text-sm bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-[var(--on-primary)] flex items-center gap-1.5 hover:opacity-90">
          <Upload className="w-4 h-4" /> 发布
        </button>
      </div>

      <div className="flex gap-4">
        {/* Canvas */}
        <div className="flex-1 glass rounded-xl p-4 relative overflow-auto" style={{ minHeight: 400 }}>
          <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 0 }}>
            <defs>
              <marker id="arrowhead" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#69E7FF" />
              </marker>
              <filter id="glow-line">
                <feGaussianBlur stdDeviation="2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            {EDGES.map((edge, i) => {
              const from = getNodeCenter(edge.from);
              const to = getNodeCenter(edge.to);
              return (
                <g key={i} filter="url(#glow-line)">
                  <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#69E7FF" strokeWidth={1.5} strokeOpacity={0.5} markerEnd="url(#arrowhead)" />
                  {edge.label && (
                    <text x={(from.x + to.x) / 2} y={(from.y + to.y) / 2 - 6} fill="#69E7FF" fontSize="10" textAnchor="middle" opacity={0.7}>
                      {edge.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Nodes */}
          <div className="relative" style={{ zIndex: 1 }}>
            {NODES.map((node) => {
              const isSelected = selectedNode === node.id;
              const NodeIcon = node.icon;
              const borderColor =
                node.type === "input" ? "#69E7FF" :
                node.type === "output" ? "#06D6A0" : "#7C5CFF";
              return (
                <div
                  key={node.id}
                  onClick={() => setSelectedNode(isSelected ? null : node.id)}
                  className="absolute flex items-center gap-2 px-4 py-3 rounded-xl cursor-pointer transition-all select-none"
                  style={{
                    left: node.x,
                    top: node.y,
                    backgroundColor: isSelected ? "rgba(124,92,255,0.15)" : "rgba(255,255,255,0.06)",
                    border: `1.5px solid ${isSelected ? "#7C5CFF" : borderColor}40`,
                    boxShadow: isSelected ? `0 0 12px #7C5CFF40` : "none",
                    backdropFilter: "blur(12px)",
                  }}
                >
                  <div className="w-6 h-6 rounded flex items-center justify-center" style={{ backgroundColor: `${borderColor}20` }}>
                    <NodeIcon className="w-3.5 h-3.5" style={{ color: borderColor }} />
                  </div>
                  <div>
                    <p className="text-xs font-medium whitespace-nowrap">{node.name}</p>
                    {node.model && <p className="text-[10px] text-[var(--muted-foreground)]">{node.model}</p>}
                  </div>
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: borderColor, boxShadow: `0 0 4px ${borderColor}` }} />
                </div>
              );
            })}
          </div>
        </div>

        {/* Node Library */}
        <div className="w-64 flex-shrink-0 glass rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold">节点库</h3>
          {[
            { title: "输入节点", items: [{ name: "视频流输入", desc: "RTSP/GB28181" }, { name: "图片输入", desc: "上传/批量" }, { name: "API输入", desc: "HTTP接口" }] },
            { title: "处理节点", items: [{ name: "目标检测", desc: "YOLO系列" }, { name: "分类识别", desc: "ResNet等" }, { name: "条件判断", desc: "阈值分支" }, { name: "数据转换", desc: "格式处理" }] },
            { title: "输出节点", items: [{ name: "结果输出", desc: "结构化输出" }, { name: "通知输出", desc: "消息推送" }, { name: "API回调", desc: "HTTP回调" }] },
          ].map((group) => (
            <div key={group.title}>
              <h4 className="text-xs font-medium text-[var(--muted-foreground)] mb-1.5">{group.title}</h4>
              <div className="space-y-1">
                {group.items.map((item) => (
                  <div key={item.name} className="p-2 rounded-lg hover:bg-[var(--muted)] cursor-pointer transition-colors">
                    <p className="text-xs font-medium">{item.name}</p>
                    <p className="text-[10px] text-[var(--muted-foreground)]">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Properties Panel */}
      {selected && (
        <div className="glass rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Settings className="w-4 h-4 text-[var(--primary)]" /> {selected.name} - 属性配置
            </h3>
          </div>
          <div className="grid grid-cols-4 gap-3">
            <div>
              <label className="text-xs text-[var(--muted-foreground)] mb-1 block">模型选择</label>
              <select className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]">
                <option>车辆检测-YOLOv8n v2.1</option>
                <option>烟火识别-YOLOv5s v1.3</option>
                <option>多模态通用识别</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-[var(--muted-foreground)] mb-1 block">置信阈值</label>
              <input type="number" defaultValue={0.5} step={0.05} className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]" />
            </div>
            <div>
              <label className="text-xs text-[var(--muted-foreground)] mb-1 block">标签过滤</label>
              <input placeholder="全部标签" className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]" />
            </div>
            <div>
              <label className="text-xs text-[var(--muted-foreground)] mb-1 block">NMS阈值</label>
              <input type="number" defaultValue={0.45} step={0.05} className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
