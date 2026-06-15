"use client";

import React, { useEffect, useState } from "react";
import { Search, Download, Rocket, Shield, ChevronDown, ChevronUp } from "lucide-react";

interface Model {
  id: string;
  name: string;
  version: string;
  architecture: string;
  mAP: number;
  precision: number;
  recall: number;
  f1: number;
  dataset: string;
  size: string;
  created: string;
  color: string;
}

const MODELS: Model[] = [
  { id: "1", name: "车辆检测", version: "v2.1", architecture: "YOLOv8n", mAP: 0.923, precision: 0.912, recall: 0.884, f1: 0.898, dataset: "交通路口数据集A", size: "14.2MB", created: "2025-01-13", color: "#7C5CFF" },
  { id: "2", name: "烟火识别", version: "v1.3", architecture: "YOLOv5s", mAP: 0.876, precision: 0.854, recall: 0.862, f1: 0.858, dataset: "仓库烟火数据集", size: "12.1MB", created: "2025-01-10", color: "#FF6B6B" },
  { id: "3", name: "人员检测", version: "v3.0", architecture: "YOLOv8m", mAP: 0.901, precision: 0.892, recall: 0.878, f1: 0.885, dataset: "行人检测数据集", size: "26.5MB", created: "2025-01-08", color: "#69E7FF" },
  { id: "4", name: "安全帽检测", version: "v1.7", architecture: "YOLOv5m", mAP: 0.945, precision: 0.936, recall: 0.928, f1: 0.932, dataset: "工地安全数据集", size: "18.4MB", created: "2025-01-06", color: "#06D6A0" },
  { id: "5", name: "缺陷检测", version: "v2.0", architecture: "ResNet50", mAP: 0.812, precision: 0.798, recall: 0.786, f1: 0.792, dataset: "工业缺陷数据集", size: "45.8MB", created: "2025-01-04", color: "#FFD166" },
  { id: "6", name: "PPE检测", version: "v1.1", architecture: "YOLOv8l", mAP: 0.934, precision: 0.922, recall: 0.918, f1: 0.920, dataset: "劳保用品数据集", size: "42.3MB", created: "2025-01-02", color: "#EF476F" },
];

export default function ModelLibraryPage() {
  const [mounted, setMounted] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [archFilter, setArchFilter] = useState("all");
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const filtered = archFilter === "all" ? MODELS : MODELS.filter((m) => m.architecture.startsWith(archFilter));

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-[var(--muted-foreground)]" />
          <input placeholder="搜索模型..." className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]" />
        </div>
        <div className="flex gap-1.5">
          {["all", "YOLOv5", "YOLOv8", "ResNet"].map((a) => (
            <button
              key={a}
              onClick={() => setArchFilter(a)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                archFilter === a ? "bg-[var(--primary)] text-[var(--on-primary)]" : "bg-[var(--muted)] text-[var(--muted-foreground)]"
              }`}
            >
              {a === "all" ? "全部" : a}
            </button>
          ))}
        </div>
      </div>

      {/* Model Grid */}
      <div className="grid grid-cols-3 gap-4">
        {filtered.map((model) => {
          const isExpanded = expandedId === model.id;
          return (
            <div key={model.id} className="glass rounded-xl overflow-hidden hover:border-[var(--primary)]/30 transition-all">
              <div className="p-5 space-y-3 cursor-pointer" onClick={() => setExpandedId(isExpanded ? null : model.id)}>
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${model.color}20` }}>
                      <Shield className="w-5 h-5" style={{ color: model.color }} />
                    </div>
                    <div>
                      <h4 className="font-medium">{model.name}</h4>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="px-1.5 py-0.5 rounded text-xs bg-[var(--primary)]/10 text-[var(--primary)]">{model.architecture}</span>
                        <span className="text-xs text-[var(--muted-foreground)]">{model.version}</span>
                      </div>
                    </div>
                  </div>
                  {isExpanded ? <ChevronUp className="w-4 h-4 text-[var(--muted-foreground)]" /> : <ChevronDown className="w-4 h-4 text-[var(--muted-foreground)]" />}
                </div>

                {/* mAP */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--muted-foreground)]">mAP</span>
                  <span className="text-2xl font-bold text-[var(--success)]" style={{ textShadow: "0 0 12px rgba(6,214,160,0.4)" }}>{model.mAP.toFixed(3)}</span>
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "精确率", value: model.precision },
                    { label: "召回率", value: model.recall },
                    { label: "F1", value: model.f1 },
                  ].map((m) => (
                    <div key={m.label} className="p-2 rounded-lg bg-[var(--muted)]">
                      <p className="text-xs text-[var(--muted-foreground)]">{m.label}</p>
                      <p className="text-sm font-medium mt-0.5">{m.value.toFixed(3)}</p>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
                  <span>{model.dataset}</span>
                  <span>{model.size}</span>
                </div>
              </div>

              {/* Expanded Detail */}
              {isExpanded && (
                <div className="px-5 pb-4 space-y-3 border-t border-[var(--outline-variant)]/50 pt-3">
                  <h5 className="text-xs font-medium text-[var(--muted-foreground)]">训练参数</h5>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {[
                      { label: "Epochs", value: "200" },
                      { label: "Batch Size", value: "32" },
                      { label: "学习率", value: "0.001" },
                      { label: "优化器", value: "AdamW" },
                      { label: "图片尺寸", value: "640×640" },
                      { label: "预训练", value: "COCO" },
                    ].map((p) => (
                      <div key={p.label} className="flex justify-between p-1.5 rounded bg-[var(--muted)]">
                        <span className="text-[var(--muted-foreground)]">{p.label}</span>
                        <span>{p.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex border-t border-[var(--outline-variant)]/50">
                <button className="flex-1 py-2.5 text-xs text-[var(--muted-foreground)] hover:bg-[var(--muted)] flex items-center justify-center gap-1 transition-colors">
                  <Download className="w-3.5 h-3.5" /> 下载
                </button>
                <button className="flex-1 py-2.5 text-xs text-[var(--muted-foreground)] hover:bg-[var(--muted)] flex items-center justify-center gap-1 border-l border-[var(--outline-variant)]/50 transition-colors">
                  <Rocket className="w-3.5 h-3.5" /> 部署
                </button>
                <a href="/validation" className="flex-1 py-2.5 text-xs text-[var(--muted-foreground)] hover:bg-[var(--muted)] flex items-center justify-center gap-1 border-l border-[var(--outline-variant)]/50 transition-colors">
                  <Shield className="w-3.5 h-3.5" /> 验证
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
