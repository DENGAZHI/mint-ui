"use client";

import React, { useEffect, useState } from "react";
import { Search, Plus, Pause, Play, Square, Loader2, CheckCircle2, AlertTriangle, Clock, X } from "lucide-react";

type TrainStatus = "pending" | "training" | "completed" | "paused" | "failed";

interface TrainTask {
  id: string;
  name: string;
  architecture: string;
  status: TrainStatus;
  progress: number;
  loss: string;
  mAP: string;
  epoch: string;
  gpu: string;
  created: string;
}

const MOCK_TASKS: TrainTask[] = [
  { id: "1", name: "YOLOv8-车辆检测优化", architecture: "YOLOv8", status: "training", progress: 42, loss: "0.032", mAP: "-", epoch: "84/200", gpu: "A100 x2", created: "2025-01-15 10:00" },
  { id: "2", name: "烟火识别模型v3", architecture: "YOLOv5", status: "training", progress: 78, loss: "0.018", mAP: "0.87", epoch: "156/200", gpu: "V100 x1", created: "2025-01-14 15:30" },
  { id: "3", name: "安全帽检测v2.1", architecture: "YOLOv8", status: "completed", progress: 100, loss: "0.009", mAP: "0.945", epoch: "200/200", gpu: "A100 x1", created: "2025-01-13 09:00" },
  { id: "4", name: "行人重识别模型", architecture: "ResNet50", status: "completed", progress: 100, loss: "0.015", mAP: "0.901", epoch: "300/300", gpu: "A100 x2", created: "2025-01-12 14:00" },
  { id: "5", name: "缺陷检测-YOLOv5s", architecture: "YOLOv5", status: "pending", progress: 0, loss: "-", mAP: "-", epoch: "0/200", gpu: "待分配", created: "2025-01-15 14:00" },
  { id: "6", name: "夜间行人检测v1", architecture: "YOLOv8", status: "failed", progress: 23, loss: "0.412", mAP: "-", epoch: "46/200", gpu: "V100 x1", created: "2025-01-11 08:00" },
];

const STATUS_CONFIG: Record<TrainStatus, { label: string; color: string; icon: React.ElementType }> = {
  pending: { label: "待训练", color: "text-[var(--warning)]", icon: Clock },
  training: { label: "训练中", color: "text-[var(--accent)]", icon: Loader2 },
  completed: { label: "已完成", color: "text-[var(--success)]", icon: CheckCircle2 },
  paused: { label: "已暂停", color: "text-[var(--muted-foreground)]", icon: Pause },
  failed: { label: "失败", color: "text-[var(--error)]", icon: AlertTriangle },
};

export default function TrainingTasksPage() {
  const [mounted, setMounted] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const counts = {
    training: MOCK_TASKS.filter((t) => t.status === "training").length,
    completed: MOCK_TASKS.filter((t) => t.status === "completed").length,
    pending: MOCK_TASKS.filter((t) => t.status === "pending").length,
    failed: MOCK_TASKS.filter((t) => t.status === "failed").length,
  };

  const filtered = statusFilter === "all" ? MOCK_TASKS : MOCK_TASKS.filter((t) => t.status === statusFilter);

  return (
    <div className="space-y-5">
      {/* Top Actions */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-[var(--muted-foreground)]" />
          <input placeholder="搜索训练任务..." className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]" />
        </div>
        <div className="flex gap-1.5">
          {["all", "training", "completed", "pending", "failed"].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === s ? "bg-[var(--primary)] text-[var(--on-primary)]" : "bg-[var(--muted)] text-[var(--muted-foreground)]"
              }`}
            >
              {s === "all" ? "全部" : STATUS_CONFIG[s as TrainStatus]?.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="ml-auto px-4 py-2 rounded-lg text-sm font-medium bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-[var(--on-primary)] flex items-center gap-1.5 hover:opacity-90"
        >
          <Plus className="w-4 h-4" /> 新建训练任务
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "训练中", value: counts.training, color: "text-[var(--accent)]" },
          { label: "已完成", value: counts.completed, color: "text-[var(--success)]" },
          { label: "待训练", value: counts.pending, color: "text-[var(--warning)]" },
          { label: "失败", value: counts.failed, color: "text-[var(--error)]" },
        ].map((s) => (
          <div key={s.label} className="glass rounded-xl p-4">
            <p className="text-xs text-[var(--muted-foreground)]">{s.label}</p>
            <p className={`text-xl font-bold mt-1 ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Task Cards */}
      <div className="grid grid-cols-2 gap-4">
        {filtered.map((task) => {
          const sc = STATUS_CONFIG[task.status];
          const StatusIcon = sc.icon;
          return (
            <div key={task.id} className="glass rounded-xl p-5 space-y-3 hover:border-[var(--primary)]/30 transition-colors">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-medium">{task.name}</h4>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="px-1.5 py-0.5 rounded text-xs bg-[var(--primary)]/10 text-[var(--primary)]">{task.architecture}</span>
                    <span className="px-1.5 py-0.5 rounded text-xs bg-[var(--muted)] text-[var(--muted-foreground)]">{task.gpu}</span>
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1 text-xs ${sc.color}`}>
                  <StatusIcon className={`w-3.5 h-3.5 ${task.status === "training" ? "animate-spin" : ""}`} />
                  {sc.label}
                </span>
              </div>

              {/* Progress */}
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--muted-foreground)]">训练进度</span>
                  <span>{task.progress}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--muted)]">
                  <div
                    className={`h-full rounded-full ${
                      task.status === "failed" ? "bg-[var(--error)]" : "bg-gradient-to-r from-[var(--primary)] to-[var(--accent)]"
                    }`}
                    style={{ width: `${task.progress}%` }}
                  />
                </div>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: "Loss", value: task.loss },
                  { label: "mAP", value: task.mAP },
                  { label: "Epoch", value: task.epoch },
                ].map((m) => (
                  <div key={m.label} className="p-2 rounded-lg bg-[var(--muted)]">
                    <p className="text-xs text-[var(--muted-foreground)]">{m.label}</p>
                    <p className="text-sm font-medium mt-0.5">{m.value}</p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--muted-foreground)]">{task.created}</span>
                <div className="flex gap-1.5">
                  {task.status === "training" && (
                    <>
                      <button className="p-1.5 rounded hover:bg-[var(--muted)]"><Pause className="w-3.5 h-3.5 text-[var(--warning)]" /></button>
                      <button className="p-1.5 rounded hover:bg-[var(--muted)]"><Square className="w-3.5 h-3.5 text-[var(--error)]" /></button>
                    </>
                  )}
                  {task.status === "paused" && (
                    <button className="p-1.5 rounded hover:bg-[var(--muted)]"><Play className="w-3.5 h-3.5 text-[var(--success)]" /></button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="glass rounded-2xl p-6 w-full max-w-lg space-y-4 border border-[var(--outline-variant)]">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">新建训练任务</h3>
              <button onClick={() => setShowModal(false)} className="p-1 rounded hover:bg-[var(--muted)]"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1 block">任务名称</label>
                <input className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]" placeholder="输入任务名称" />
              </div>
              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1 block">训练数据集</label>
                <select className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]">
                  <option>交通路口数据集 A</option>
                  <option>仓库烟火数据集</option>
                  <option>行人检测数据集</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1 block">模型架构</label>
                <div className="flex gap-2">
                  {["YOLOv5", "YOLOv8", "ResNet50"].map((a) => (
                    <button key={a} className="flex-1 px-3 py-2 rounded-lg text-xs bg-[var(--muted)] text-[var(--on-surface)] hover:bg-[var(--surface-container-high)] transition-colors">{a}</button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] mb-1 block">Epochs</label>
                  <input type="number" defaultValue={200} className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]" />
                </div>
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] mb-1 block">Batch Size</label>
                  <input type="number" defaultValue={32} className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]" />
                </div>
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] mb-1 block">学习率</label>
                  <input type="number" step="0.001" defaultValue={0.001} className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]" />
                </div>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setShowModal(false)} className="flex-1 py-2 rounded-lg text-sm bg-[var(--muted)] text-[var(--on-surface)]">取消</button>
              <button className="flex-1 py-2 rounded-lg text-sm bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-[var(--on-primary)]">创建任务</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
