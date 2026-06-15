"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Search, Plus, Eye, Trash2, FileImage, Video, Clock, CheckCircle2, AlertTriangle, Loader2, X, ScanSearch, ImageIcon, ChevronLeft, ChevronRight } from "lucide-react";

type TaskStatus = "pending" | "processing" | "running" | "completed" | "failed" | "stopped";
type TaskType = "image" | "video";

interface DetectionObject {
  label: string;
  category?: string;
  confidence: number;
  bbox?: { x: number; y: number; width: number; height: number };
  attributes?: string;
  color?: string;
}

interface TaskResult {
  id: string;
  index: number;
  original_image: string;
  scene_type?: string;
  scene_description?: string;
  objects: DetectionObject[];
  alerts: string[];
  created_at: string;
}

interface DetectTask {
  id: string;
  task_type: TaskType;
  status: TaskStatus;
  protocol_type: string | null;
  stream_url: string | null;
  frame_interval: number;
  dag_config: { name?: string; type?: string; label_names?: string[]; scene_id?: string } | null;
  created_at: string;
  updated_at: string | null;
  stopped_at: string | null;
  result_count: number;
}

const STATUS_CONFIG: Record<TaskStatus, { label: string; color: string; icon: React.ElementType; pulse: boolean }> = {
  pending: { label: "待处理", color: "text-[var(--warning)]", icon: Clock, pulse: false },
  processing: { label: "处理中", color: "text-[var(--accent)]", icon: Loader2, pulse: true },
  running: { label: "运行中", color: "text-[var(--accent)]", icon: Loader2, pulse: true },
  completed: { label: "已完成", color: "text-[var(--success)]", icon: CheckCircle2, pulse: false },
  failed: { label: "失败", color: "text-[var(--error)]", icon: AlertTriangle, pulse: false },
  stopped: { label: "已停止", color: "text-[var(--muted-foreground)]", icon: Clock, pulse: false },
};

export default function DetectTasksPage() {
  const [mounted, setMounted] = useState(false);
  const [tasks, setTasks] = useState<DetectTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  // Task detail modal
  const [selectedTask, setSelectedTask] = useState<DetectTask | null>(null);
  const [taskResults, setTaskResults] = useState<TaskResult[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [currentResultIdx, setCurrentResultIdx] = useState(0);
  const annotatedCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => { setMounted(true); }, []);

  // Load tasks from API
  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== "all") params.set("task_type", typeFilter);
      params.set("page_size", "50");
      const res = await fetch(`/api/history?${params}`);
      const data = await res.json();
      if (data.success) {
        setTasks(data.data.tasks || []);
      }
    } catch (err) {
      console.error("Failed to load tasks:", err);
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    if (mounted) loadTasks();
  }, [mounted, loadTasks]);

  // Load task detail
  const openTaskDetail = async (task: DetectTask) => {
    setSelectedTask(task);
    setDetailLoading(true);
    setCurrentResultIdx(0);
    setTaskResults([]);
    try {
      const res = await fetch(`/api/history/${task.id}`);
      const data = await res.json();
      if (data.success && data.data.results) {
        setTaskResults(data.data.results);
      }
    } catch (err) {
      console.error("Failed to load task detail:", err);
    } finally {
      setDetailLoading(false);
    }
  };

  // Draw annotated canvas for task detail
  useEffect(() => {
    if (!selectedTask || taskResults.length === 0) return;
    const current = taskResults[currentResultIdx];
    if (!current?.original_image || !current.objects?.length) return;

    const canvas = annotatedCanvasRef.current;
    if (!canvas) return;

    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.drawImage(img, 0, 0);

      current.objects.forEach((obj: DetectionObject) => {
        if (!obj.bbox) return;
        const { x, y, width: w, height: h } = obj.bbox;
        const px = (x / 100) * img.width;
        const py = (y / 100) * img.height;
        const pw = (w / 100) * img.width;
        const ph = (h / 100) * img.height;

        const color = obj.color || "#7C5CFF";

        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.strokeRect(px, py, pw, ph);
        ctx.shadowBlur = 0;

        ctx.fillStyle = color + "15";
        ctx.fillRect(px, py, pw, ph);

        const labelText = `${obj.label} ${(obj.confidence * 100).toFixed(0)}%`;
        const fontSize = Math.max(16, Math.min(img.width, img.height) * 0.025);
        ctx.font = `bold ${fontSize}px "Inter", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif`;
        const tw = ctx.measureText(labelText).width;
        const labelH = fontSize + 10;
        const labelW = tw + 16;
        const labelY = py - labelH > 0 ? py - labelH : py;

        const radius = 4;
        ctx.beginPath();
        ctx.moveTo(px + radius, labelY);
        ctx.lineTo(px + labelW - radius, labelY);
        ctx.quadraticCurveTo(px + labelW, labelY, px + labelW, labelY + radius);
        ctx.lineTo(px + labelW, labelY + labelH - radius);
        ctx.quadraticCurveTo(px + labelW, labelY + labelH, px + labelW - radius, labelY + labelH);
        ctx.lineTo(px + radius, labelY + labelH);
        ctx.quadraticCurveTo(px, labelY + labelH, px, labelY + labelH - radius);
        ctx.lineTo(px, labelY + radius);
        ctx.quadraticCurveTo(px, labelY, px + radius, labelY);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();

        ctx.fillStyle = "#FFFFFF";
        ctx.font = `bold ${fontSize}px "Inter", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif`;
        ctx.fillText(labelText, px + 8, labelY + fontSize + 2);
      });
    };
    img.src = current.original_image;
  }, [selectedTask, taskResults, currentResultIdx]);

  // Delete task
  const deleteTask = async (taskId: string) => {
    try {
      const res = await fetch(`/api/history/${taskId}`, { method: "DELETE" });
      if (res.ok) {
        setTasks((prev) => prev.filter((t) => t.id !== taskId));
      }
    } catch (err) {
      console.error("Failed to delete task:", err);
    }
  };

  if (!mounted) return null;

  const filtered = tasks.filter((t) => {
    if (statusFilter !== "all" && t.status !== statusFilter) return false;
    if (search && !t.id.includes(search) && !(t.dag_config?.name || "").includes(search)) return false;
    return true;
  });

  const counts = {
    all: tasks.length,
    processing: tasks.filter((t) => t.status === "processing" || t.status === "running").length,
    completed: tasks.filter((t) => t.status === "completed").length,
    failed: tasks.filter((t) => t.status === "failed").length,
  };

  const currentDetailResult = taskResults[currentResultIdx];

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
          <option value="running">运行中</option>
          <option value="completed">已完成</option>
          <option value="failed">失败</option>
          <option value="stopped">已停止</option>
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
        {loading ? (
          <div className="flex items-center justify-center py-12 text-[var(--muted-foreground)]">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> 加载中...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-[var(--muted-foreground)]">
            <FileImage className="w-8 h-8 mb-2 opacity-50" />
            <p className="text-sm">暂无检测任务</p>
            <Link href="/upload-detect" className="text-xs text-[var(--primary)] hover:underline mt-1">
              去上传检测
            </Link>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[var(--muted-foreground)] text-xs border-b border-[var(--outline-variant)]">
                <th className="py-3 px-4 text-left">任务 ID</th>
                <th className="py-3 px-4 text-left">任务名称</th>
                <th className="py-3 px-4 text-left">类型</th>
                <th className="py-3 px-4 text-left">识别标签</th>
                <th className="py-3 px-4 text-left">结果数</th>
                <th className="py-3 px-4 text-left">状态</th>
                <th className="py-3 px-4 text-left">创建时间</th>
                <th className="py-3 px-4 text-left">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((task) => {
                const sc = STATUS_CONFIG[task.status as TaskStatus] || STATUS_CONFIG.pending;
                const StatusIcon = sc.icon;
                return (
                  <tr key={task.id} className="border-b border-[var(--outline-variant)]/50 hover:bg-[var(--muted)]/30 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs">#{task.id.substring(0, 8)}</td>
                    <td className="py-3 px-4 font-medium">{task.dag_config?.name || (task.task_type === "image" ? "图片检测" : "视频检测")}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${
                        task.task_type === "image" ? "bg-[var(--primary)]/10 text-[var(--primary)]" : "bg-[var(--accent)]/10 text-[var(--accent)]"
                      }`}>
                        {task.task_type === "image" ? <FileImage className="w-3 h-3" /> : <Video className="w-3 h-3" />}
                        {task.task_type === "image" ? "图片" : "视频"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[var(--muted-foreground)] text-xs max-w-[200px] truncate">
                      {task.dag_config?.label_names?.join("、") || "-"}
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-xs font-medium text-[var(--primary)]">{task.result_count}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1 text-xs ${sc.color}`}>
                        <StatusIcon className={`w-3.5 h-3.5 ${sc.pulse ? "animate-spin" : ""}`} />
                        {sc.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[var(--muted-foreground)] text-xs">
                      {new Date(task.created_at).toLocaleString("zh-CN")}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openTaskDetail(task)}
                          className="p-1 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors"
                          title="查看详情"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => deleteTask(task.id)}
                          className="p-1 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--error)] transition-colors"
                          title="删除"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {!loading && filtered.length > 0 && (
          <div className="px-4 py-3 text-xs text-[var(--muted-foreground)] border-t border-[var(--outline-variant)]/50">
            共 {filtered.length} 条记录
          </div>
        )}
      </div>

      {/* Task Detail Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setSelectedTask(null)}>
          <div
            className="relative w-[90vw] max-w-5xl max-h-[85vh] glass rounded-2xl p-6 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-semibold">
                  {selectedTask.dag_config?.name || "检测任务详情"}
                </h2>
                <p className="text-xs text-[var(--muted-foreground)] mt-1">
                  任务 ID: {selectedTask.id} · 创建时间: {new Date(selectedTask.created_at).toLocaleString("zh-CN")}
                </p>
              </div>
              <button
                onClick={() => setSelectedTask(null)}
                className="p-2 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--on-surface)] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            {detailLoading ? (
              <div className="flex items-center justify-center py-20 text-[var(--muted-foreground)]">
                <Loader2 className="w-5 h-5 animate-spin mr-2" /> 加载检测结果...
              </div>
            ) : taskResults.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-[var(--muted-foreground)]">
                <ImageIcon className="w-8 h-8 mb-2 opacity-50" />
                <p className="text-sm">该任务无检测结果</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Image Navigation */}
                {taskResults.length > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentResultIdx(Math.max(0, currentResultIdx - 1))}
                      disabled={currentResultIdx === 0}
                      className="p-1.5 rounded-lg bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--on-surface)] disabled:opacity-30 transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="flex gap-1.5 overflow-x-auto">
                      {taskResults.map((_, idx) => (
                        <button
                          key={idx}
                          onClick={() => setCurrentResultIdx(idx)}
                          className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                            idx === currentResultIdx
                              ? "bg-[var(--primary)] text-[var(--on-primary)]"
                              : "bg-[var(--muted)] text-[var(--muted-foreground)]"
                          }`}
                        >
                          图片 {idx + 1}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => setCurrentResultIdx(Math.min(taskResults.length - 1, currentResultIdx + 1))}
                      disabled={currentResultIdx === taskResults.length - 1}
                      className="p-1.5 rounded-lg bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--on-surface)] disabled:opacity-30 transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <span className="text-xs text-[var(--muted-foreground)] ml-2">
                      {currentResultIdx + 1} / {taskResults.length}
                    </span>
                  </div>
                )}

                {currentDetailResult && (
                  <>
                    {/* Original vs Annotated Comparison */}
                    <div className="grid grid-cols-2 gap-4">
                      {/* Original Image */}
                      <div className="rounded-xl overflow-hidden border border-[var(--outline-variant)]">
                        <div className="px-3 py-2 bg-[var(--muted)]/50 flex items-center gap-2">
                          <ImageIcon className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
                          <span className="text-xs font-medium">原图</span>
                        </div>
                        <div className="bg-[var(--muted)]/20">
                          {currentDetailResult.original_image ? (
                            <img src={currentDetailResult.original_image} alt="原图" className="w-full h-auto" />
                          ) : (
                            <div className="flex items-center justify-center h-48 text-[var(--muted-foreground)] text-sm">
                              无原图数据
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Annotated Image */}
                      <div className="rounded-xl overflow-hidden border border-[var(--outline-variant)]">
                        <div className="px-3 py-2 bg-[var(--muted)]/50 flex items-center gap-2">
                          <ScanSearch className="w-3.5 h-3.5 text-[var(--primary)]" />
                          <span className="text-xs font-medium">检测结果</span>
                          {currentDetailResult.objects.length > 0 && (
                            <span className="ml-auto text-xs text-[var(--success)] font-medium">
                              识别 {currentDetailResult.objects.length} 个目标
                            </span>
                          )}
                        </div>
                        <div className="bg-[var(--muted)]/20">
                          {currentDetailResult.original_image && currentDetailResult.objects.length > 0 ? (
                            <canvas ref={annotatedCanvasRef} className="w-full h-auto" />
                          ) : currentDetailResult.original_image ? (
                            <img src={currentDetailResult.original_image} alt="检测结果" className="w-full h-auto opacity-50" />
                          ) : (
                            <div className="flex items-center justify-center h-48 text-[var(--muted-foreground)] text-sm">
                              无检测图
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Scene Info & Detection Results */}
                    <div className="grid grid-cols-2 gap-4">
                      {/* Scene Info & Alerts */}
                      <div className="glass rounded-xl p-4">
                        <h4 className="text-sm font-semibold mb-3">场景信息</h4>
                        <div className="space-y-3">
                          {currentDetailResult.scene_type && (
                            <div className="p-3 rounded-lg bg-[var(--muted)]">
                              <div className="flex items-center gap-2 mb-1">
                                <ScanSearch className="w-4 h-4 text-[var(--primary)]" />
                                <span className="text-sm font-medium">{currentDetailResult.scene_type}</span>
                              </div>
                              <p className="text-xs text-[var(--muted-foreground)]">{currentDetailResult.scene_description}</p>
                            </div>
                          )}
                          {currentDetailResult.alerts.length > 0 && (
                            <div className="p-3 rounded-lg border border-[var(--error)]/30 bg-[var(--error)]/5">
                              <p className="text-xs font-medium text-[var(--error)] mb-1">告警信息</p>
                              {currentDetailResult.alerts.map((alert: string, i: number) => (
                                <p key={i} className="text-xs text-[var(--error)]/80">{alert}</p>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Objects Table */}
                      <div className="glass rounded-xl p-4">
                        <h4 className="text-sm font-semibold mb-3">检测目标列表</h4>
                        {currentDetailResult.objects.length > 0 ? (
                          <div className="overflow-y-auto max-h-60">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="text-[var(--muted-foreground)] border-b border-[var(--outline-variant)]">
                                  <th className="pb-2 text-left">标签</th>
                                  <th className="pb-2 text-left">置信度</th>
                                  <th className="pb-2 text-left">属性</th>
                                </tr>
                              </thead>
                              <tbody>
                                {currentDetailResult.objects.map((obj: DetectionObject, i: number) => (
                                  <tr key={i} className="border-b border-[var(--outline-variant)]/50">
                                    <td className="py-1.5">
                                      <span className="flex items-center gap-1.5">
                                        <span
                                          className="w-2 h-2 rounded-full"
                                          style={{ backgroundColor: obj.color || "#7C5CFF" }}
                                        />
                                        {obj.label}
                                      </span>
                                    </td>
                                    <td className="py-1.5">
                                      <span className={`font-medium ${(obj.confidence * 100) >= 70 ? "text-[var(--success)]" : "text-[var(--warning)]"}`}>
                                        {(obj.confidence * 100).toFixed(1)}%
                                      </span>
                                    </td>
                                    <td className="py-1.5 text-[var(--muted-foreground)]">{obj.attributes || "-"}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="text-sm text-[var(--muted-foreground)] text-center py-4">无检测目标</p>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
