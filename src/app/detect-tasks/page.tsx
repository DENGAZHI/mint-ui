"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Filter, Plus, Eye, Trash2, FileImage, Video, Clock, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";

type TaskStatus = "pending" | "processing" | "completed" | "failed";
type TaskType = "image" | "video";

interface DetectTask {
  id: string;
  name: string;
  type: TaskType;
  model: string;
  status: TaskStatus;
  created: string;
}

const MOCK_TASKS: DetectTask[] = [
  { id: "DT-2025011", name: "交通路口车辆检测", type: "image", model: "车辆检测 v2.1", status: "completed", created: "2025-01-15 14:23" },
  { id: "DT-2025010", name: "仓库烟火巡检", type: "video", model: "烟火识别 v1.3", status: "processing", created: "2025-01-15 13:45" },
  { id: "DT-2025009", name: "河道垂钓监测", type: "video", model: "多模态通用识别", status: "completed", created: "2025-01-15 12:10" },
  { id: "DT-2025008", name: "农田病虫害检测", type: "image", model: "多模态通用识别", status: "processing", created: "2025-01-15 11:32" },
  { id: "DT-2025007", name: "工地安全帽检测", type: "image", model: "安全帽检测 v1.7", status: "completed", created: "2025-01-15 10:05" },
  { id: "DT-2025006", name: "园区入侵检测", type: "video", model: "人员检测 v3.0", status: "failed", created: "2025-01-14 17:30" },
  { id: "DT-2025005", name: "夜间车辆识别", type: "image", model: "车辆检测 v2.1", status: "completed", created: "2025-01-14 16:12" },
  { id: "DT-2025004", name: "森林防火监控", type: "video", model: "烟火识别 v1.3", status: "pending", created: "2025-01-14 15:00" },
];

const STATUS_CONFIG: Record<TaskStatus, { label: string; color: string; icon: React.ElementType; pulse: boolean }> = {
  pending: { label: "待处理", color: "text-[var(--warning)]", icon: Clock, pulse: false },
  processing: { label: "处理中", color: "text-[var(--accent)]", icon: Loader2, pulse: true },
  completed: { label: "已完成", color: "text-[var(--success)]", icon: CheckCircle2, pulse: false },
  failed: { label: "失败", color: "text-[var(--error)]", icon: AlertTriangle, pulse: false },
};

export default function DetectTasksPage() {
  const [mounted, setMounted] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const filtered = MOCK_TASKS.filter((t) => {
    if (statusFilter !== "all" && t.status !== statusFilter) return false;
    if (typeFilter !== "all" && t.type !== typeFilter) return false;
    if (search && !t.name.includes(search) && !t.id.includes(search)) return false;
    return true;
  });

  const counts = {
    all: MOCK_TASKS.length,
    processing: MOCK_TASKS.filter((t) => t.status === "processing").length,
    completed: MOCK_TASKS.filter((t) => t.status === "completed").length,
    failed: MOCK_TASKS.filter((t) => t.status === "failed").length,
  };

  return (
    <div className="space-y-5">
      {/* Top Actions */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-[var(--muted-foreground)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索任务..."
            className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
        >
          <option value="all">全部状态</option>
          <option value="pending">待处理</option>
          <option value="processing">处理中</option>
          <option value="completed">已完成</option>
          <option value="failed">失败</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
        >
          <option value="all">全部类型</option>
          <option value="image">图片</option>
          <option value="video">视频</option>
        </select>
        <Link
          href="/upload-detect"
          className="ml-auto px-4 py-2 rounded-lg text-sm font-medium bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-[var(--on-primary)] flex items-center gap-1.5 hover:opacity-90"
        >
          <Plus className="w-4 h-4" /> 新建检测任务
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "全部任务", value: counts.all, color: "text-[var(--primary)]" },
          { label: "处理中", value: counts.processing, color: "text-[var(--accent)]" },
          { label: "已完成", value: counts.completed, color: "text-[var(--success)]" },
          { label: "失败", value: counts.failed, color: "text-[var(--error)]" },
        ].map((stat) => (
          <div key={stat.label} className="glass rounded-xl p-4">
            <p className="text-xs text-[var(--muted-foreground)]">{stat.label}</p>
            <p className={`text-xl font-bold mt-1 ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Task Table */}
      <div className="glass rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[var(--muted-foreground)] text-xs border-b border-[var(--outline-variant)]">
              <th className="py-3 px-4 text-left">任务 ID</th>
              <th className="py-3 px-4 text-left">任务名称</th>
              <th className="py-3 px-4 text-left">类型</th>
              <th className="py-3 px-4 text-left">检测模型</th>
              <th className="py-3 px-4 text-left">状态</th>
              <th className="py-3 px-4 text-left">创建时间</th>
              <th className="py-3 px-4 text-left">操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((task) => {
              const sc = STATUS_CONFIG[task.status];
              const StatusIcon = sc.icon;
              return (
                <tr key={task.id} className="border-b border-[var(--outline-variant)]/50 hover:bg-[var(--muted)]/30 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs">#{task.id}</td>
                  <td className="py-3 px-4 font-medium">{task.name}</td>
                  <td className="py-3 px-4">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${
                      task.type === "image" ? "bg-[var(--primary)]/10 text-[var(--primary)]" : "bg-[var(--accent)]/10 text-[var(--accent)]"
                    }`}>
                      {task.type === "image" ? <FileImage className="w-3 h-3" /> : <Video className="w-3 h-3" />}
                      {task.type === "image" ? "图片" : "视频"}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-[var(--muted-foreground)]">{task.model}</td>
                  <td className="py-3 px-4">
                    <span className={`inline-flex items-center gap-1 text-xs ${sc.color}`}>
                      <StatusIcon className={`w-3.5 h-3.5 ${sc.pulse ? "animate-spin" : ""}`} />
                      {sc.label}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-[var(--muted-foreground)] text-xs">{task.created}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <button className="p-1 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--on-surface)] transition-colors">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button className="p-1 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--error)] transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="px-4 py-3 text-xs text-[var(--muted-foreground)] border-t border-[var(--outline-variant)]/50">
          共 {filtered.length} 条记录
        </div>
      </div>
    </div>
  );
}
