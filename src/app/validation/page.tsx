"use client";

import React, { useEffect, useState } from "react";
import { Play, FileWarning, CheckCircle2 } from "lucide-react";

export default function ValidationPage() {
  const [mounted, setMounted] = useState(false);
  const [threshold, setThreshold] = useState(0.5);
  const [iouThreshold, setIouThreshold] = useState(0.5);
  const [validated, setValidated] = useState(false);
  const [showErrorAnalysis, setShowErrorAnalysis] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const matrixData = [
    [87, 3, 1, 0, 2],
    [4, 82, 0, 1, 3],
    [1, 0, 91, 2, 1],
    [0, 2, 3, 88, 2],
    [1, 3, 1, 2, 78],
  ];
  const labels = ["车辆", "人员", "火焰", "烟雾", "背景"];

  return (
    <div className="flex gap-5">
      {/* Config Panel */}
      <div className="w-72 flex-shrink-0 space-y-4">
        <div className="glass rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold">验证配置</h3>
          <div>
            <label className="text-xs text-[var(--muted-foreground)] mb-1 block">选择模型</label>
            <select className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]">
              <option>车辆检测-YOLOv8n v2.1</option>
              <option>烟火识别-YOLOv5s v1.3</option>
              <option>人员检测-YOLOv8m v3.0</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-[var(--muted-foreground)] mb-1 block">测试数据集</label>
            <select className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]">
              <option>交通路口测试集 A</option>
              <option>仓库烟火测试集</option>
              <option>行人检测测试集</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-[var(--muted-foreground)] mb-1.5 block">置信度阈值: {threshold.toFixed(2)}</label>
            <input type="range" min={0.3} max={0.95} step={0.05} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="w-full accent-[var(--primary)]" />
          </div>
          <div>
            <label className="text-xs text-[var(--muted-foreground)] mb-1.5 block">IoU 阈值: {iouThreshold.toFixed(2)}</label>
            <input type="range" min={0.3} max={0.95} step={0.05} value={iouThreshold} onChange={(e) => setIouThreshold(Number(e.target.value))} className="w-full accent-[var(--primary)]" />
          </div>
          <button
            onClick={() => setValidated(true)}
            className="w-full py-2.5 rounded-lg text-sm font-medium bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-[var(--on-primary)] flex items-center justify-center gap-1.5 hover:opacity-90"
          >
            <Play className="w-4 h-4" /> 开始验证
          </button>
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 space-y-4">
        {validated ? (
          <>
            {/* Metrics */}
            <div className="grid grid-cols-5 gap-3">
              {[
                { label: "mAP@0.5", value: "0.923", glow: true },
                { label: "mAP@0.5:0.95", value: "0.784", glow: false },
                { label: "精确率", value: "0.912", glow: false },
                { label: "召回率", value: "0.884", glow: false },
                { label: "F1", value: "0.898", glow: false },
              ].map((m) => (
                <div key={m.label} className="glass rounded-xl p-4 text-center">
                  <p className="text-xs text-[var(--muted-foreground)]">{m.label}</p>
                  <p className={`text-xl font-bold mt-1 ${m.glow ? "text-[var(--success)]" : ""}`} style={m.glow ? { textShadow: "0 0 12px rgba(6,214,160,0.5)" } : {}}>
                    {m.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Confusion Matrix & PR Curve */}
            <div className="grid grid-cols-2 gap-4">
              {/* Confusion Matrix */}
              <div className="glass rounded-xl p-5">
                <h3 className="text-sm font-semibold mb-3">混淆矩阵</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-center">
                    <thead>
                      <tr>
                        <th className="p-1.5" />
                        {labels.map((l) => (
                          <th key={l} className="p-1.5 text-[var(--muted-foreground)]">{l}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {matrixData.map((row, i) => (
                        <tr key={i}>
                          <td className="p-1.5 text-[var(--muted-foreground)] font-medium">{labels[i]}</td>
                          {row.map((val, j) => (
                            <td
                              key={j}
                              className="p-1.5 rounded"
                              style={{
                                backgroundColor: i === j
                                  ? `rgba(6,214,160,${val / 100})`
                                  : val > 0 ? `rgba(255,107,107,${val / 100})` : "transparent",
                              }}
                            >
                              {val}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Detection Examples */}
              <div className="glass rounded-xl p-5">
                <h3 className="text-sm font-semibold mb-3">检测示例</h3>
                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="aspect-video rounded-lg bg-[var(--muted)] flex items-center justify-center text-xs text-[var(--muted-foreground)] relative overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-br from-[var(--primary)]/5 to-[var(--accent)]/5" />
                      {/* Simulated detection boxes */}
                      <div className="absolute top-2 left-3 w-12 h-8 border-2 border-[var(--success)] rounded-sm" />
                      <div className="absolute bottom-3 right-4 w-10 h-7 border-2 border-[var(--accent)] rounded-sm" />
                      <span className="relative z-10">示例 {i}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Error Analysis */}
            <div className="glass rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <FileWarning className="w-4 h-4 text-[var(--warning)]" /> 错误分析
                </h3>
                <button onClick={() => setShowErrorAnalysis(!showErrorAnalysis)} className="text-xs text-[var(--primary)] hover:underline">
                  {showErrorAnalysis ? "收起" : "展开"}
                </button>
              </div>
              {showErrorAnalysis && (
                <div className="space-y-2">
                  {[
                    { type: "误检 (FP)", count: 12, pct: 38, color: "#FF6B6B" },
                    { type: "漏检 (FN)", count: 8, pct: 25, color: "#FFD166" },
                    { type: "分类错误", count: 7, pct: 22, color: "#F78C6B" },
                    { type: "定位偏差", count: 5, pct: 16, color: "#69E7FF" },
                  ].map((e) => (
                    <div key={e.type} className="flex items-center gap-3">
                      <span className="text-xs w-24 text-[var(--muted-foreground)]">{e.type}</span>
                      <div className="flex-1 h-4 rounded-full bg-[var(--muted)] overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${e.pct}%`, backgroundColor: e.color }} />
                      </div>
                      <span className="text-xs w-16 text-right">{e.count} 次</span>
                    </div>
                  ))}
                </div>
              )}
              <button className="w-full py-2 rounded-lg text-sm bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-[var(--on-primary)] flex items-center justify-center gap-1.5 hover:opacity-90">
                <CheckCircle2 className="w-4 h-4" /> 生成验证报告
              </button>
            </div>
          </>
        ) : (
          <div className="glass rounded-xl p-16 flex flex-col items-center justify-center text-center">
            <Play className="w-12 h-12 text-[var(--muted-foreground)] mb-3" />
            <h3 className="font-medium">选择模型和数据集后开始验证</h3>
            <p className="text-sm text-[var(--muted-foreground)] mt-1">配置左侧参数后点击「开始验证」</p>
          </div>
        )}
      </div>
    </div>
  );
}
