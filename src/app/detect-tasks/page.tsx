'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Search, Eye, Trash2, Loader2, CheckCircle2, AlertTriangle,
  Clock, FileImage, Video, X, ChevronLeft, ChevronRight,
  ScanSearch, Maximize2, ZoomIn, ImageIcon, AlertCircle,
  Coins, TrendingUp, Zap, BarChart3,
} from 'lucide-react';

type TaskType = 'image' | 'video';
type TaskStatus = 'pending' | 'processing' | 'running' | 'completed' | 'failed' | 'stopped';
type DetailTab = 'result' | 'token';

interface DetectionObject {
  label: string;
  confidence: number;
  bbox: { x: number; y: number; width: number; height: number };
  color?: string;
  category?: string;
  attributes?: string;
  observation?: string;
  inference?: string;
  mask_contour?: Array<{ x: number; y: number }>;
}

interface TaskResult {
  id?: string;
  index?: number;
  original_image?: string;
  scene_type?: string;
  scene_description?: string;
  environment?: string;
  analysis?: string;
  objects: DetectionObject[];
  alerts: string[];
  output_mode?: string;
  matched_labels?: string[];
  is_keyframe?: boolean;
  keyframe_reason?: string;
  timestamp?: number;
}

interface DetectTask {
  id: string;
  task_type: TaskType;
  status: TaskStatus;
  protocol_type: string | null;
  stream_url: string | null;
  frame_interval: number;
  dag_config: { name?: string; type?: string; label_names?: string[]; scene_id?: string; output_mode?: string } | null;
  created_at: string;
  updated_at: string | null;
  stopped_at: string | null;
  result_count: number;
}

interface TokenUsageRecord {
  id: string;
  model_id: string;
  model_name: string;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  input_cost: number;
  output_cost: number;
  total_cost: number;
  image_count?: number;
  task_type?: string;
  task_id?: string;
  created_at: string;
}

const STATUS_CONFIG: Record<TaskStatus, { label: string; color: string; icon: React.ElementType; pulse: boolean }> = {
  pending: { label: "待处理", color: "text-[var(--warning)]", icon: Clock, pulse: false },
  processing: { label: "处理中", color: "text-[var(--accent)]", icon: Loader2, pulse: true },
  running: { label: "运行中", color: "text-[var(--accent)]", icon: Loader2, pulse: true },
  completed: { label: "已完成", color: "text-[var(--success)]", icon: CheckCircle2, pulse: false },
  failed: { label: "失败", color: "text-[var(--error)]", icon: AlertTriangle, pulse: false },
  stopped: { label: "已停止", color: "text-[var(--muted-foreground)]", icon: Clock, pulse: false },
};

const OUTPUT_MODE_MAP: Record<string, string> = {
  detection: '检测',
  segmentation: '分割',
  'detection+segmentation': '检测+分割',
};

const PAGE_SIZE = 10;

export default function DetectTasksPage() {
  const [mounted, setMounted] = useState(false);
  const [tasks, setTasks] = useState<DetectTask[]>([]);
  const [totalTasks, setTotalTasks] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  // Task detail modal
  const [selectedTask, setSelectedTask] = useState<DetectTask | null>(null);
  const [taskResults, setTaskResults] = useState<TaskResult[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [currentResultIdx, setCurrentResultIdx] = useState(0);
  const [detailTab, setDetailTab] = useState<DetailTab>('result');

  // Token usage
  const [tokenRecords, setTokenRecords] = useState<TokenUsageRecord[]>([]);
  const [tokenLoading, setTokenLoading] = useState(false);

  // Zoom modal
  const [zoomImage, setZoomImage] = useState<string | null>(null);

  useEffect(() => { setMounted(true); }, []);

  // Load tasks from API with pagination
  const loadTasks = useCallback(async (page?: number) => {
    setLoading(true);
    const p = page ?? currentPage;
    try {
      const params = new URLSearchParams();
      if (typeFilter !== "all") params.set("task_type", typeFilter);
      params.set("page", p.toString());
      params.set("page_size", PAGE_SIZE.toString());
      const res = await fetch(`/api/history?${params}`);
      const data = await res.json();
      if (data.success) {
        setTasks(data.data.tasks || []);
        setTotalTasks(data.data.total || 0);
      }
    } catch (err) {
      console.error("Failed to load tasks:", err);
    } finally {
      setLoading(false);
    }
  }, [typeFilter, currentPage]);

  useEffect(() => {
    if (mounted) loadTasks();
  }, [mounted, loadTasks]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [typeFilter, statusFilter, search]);

  // Load task detail
  const openTaskDetail = async (task: DetectTask) => {
    setSelectedTask(task);
    setDetailLoading(true);
    setCurrentResultIdx(0);
    setTaskResults([]);
    setDetailTab('result');
    setTokenRecords([]);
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

  // Load token usage for a task
  const loadTokenUsage = useCallback(async (taskId: string) => {
    setTokenLoading(true);
    try {
      const res = await fetch(`/api/token-usage?task_id=${taskId}&page_size=50&days=365`);
      const data = await res.json();
      if (data.success) {
        setTokenRecords(data.data.records || []);
      }
    } catch (err) {
      console.error("Failed to load token usage:", err);
    } finally {
      setTokenLoading(false);
    }
  }, []);

  // Handle tab switch
  const handleTabSwitch = (tab: DetailTab) => {
    setDetailTab(tab);
    if (tab === 'token' && selectedTask && tokenRecords.length === 0) {
      loadTokenUsage(selectedTask.id);
    }
  };

  // Render annotation overlay for a given result
  const renderAnnotationOverlay = (result: TaskResult) => {
    if (!result.objects?.length) return null;
    return (
      <div className="absolute inset-0">
        {result.objects.map((obj: DetectionObject, i: number) => {
          if (!obj.bbox) return null;
          const { x, y, width: w, height: h } = obj.bbox;
          const color = obj.color || "#7C5CFF";
          const isSegmentation = obj.mask_contour && obj.mask_contour.length > 0;
          return (
            <div key={i} className="absolute" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}>
              {/* Detection box */}
              {result.output_mode !== 'segmentation' && (
                <div
                  className="absolute inset-0 rounded-sm"
                  style={{
                    border: `2px solid ${color}`,
                    boxShadow: `0 0 6px ${color}40`,
                    backgroundColor: isSegmentation ? 'transparent' : `${color}15`,
                  }}
                />
              )}
              {/* Segmentation mask */}
              {isSegmentation && (
                <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <polygon
                    points={obj.mask_contour!.map(p => `${p.x},${p.y}`).join(' ')}
                    fill={`${color}30`}
                    stroke={color}
                    strokeWidth="0.5"
                  />
                </svg>
              )}
              {/* Label */}
              <div
                className="absolute -top-5 left-0 px-1 py-0.5 rounded text-white font-bold whitespace-nowrap z-10"
                style={{ backgroundColor: color, fontSize: '10px', lineHeight: '14px' }}
              >
                {obj.label} {Math.round(obj.confidence * 100)}%
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  // Delete task
  const deleteTask = async (taskId: string) => {
    try {
      const res = await fetch(`/api/history/${taskId}`, { method: "DELETE" });
      if (res.ok) {
        setTasks((prev) => prev.filter((t) => t.id !== taskId));
        setTotalTasks((prev) => prev - 1);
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
    all: totalTasks,
    processing: tasks.filter((t) => t.status === "processing" || t.status === "running").length,
    completed: tasks.filter((t) => t.status === "completed").length,
    failed: tasks.filter((t) => t.status === "failed").length,
  };

  const currentDetailResult = taskResults[currentResultIdx];
  const totalPages = Math.ceil(totalTasks / PAGE_SIZE);

  // Token usage summary calculations
  const tokenSummary = {
    totalInput: tokenRecords.reduce((s, r) => s + (r.input_tokens || 0), 0),
    totalOutput: tokenRecords.reduce((s, r) => s + (r.output_tokens || 0), 0),
    totalTokens: tokenRecords.reduce((s, r) => s + (r.total_tokens || 0), 0),
    totalCost: tokenRecords.reduce((s, r) => s + (r.total_cost || 0), 0),
    inputCost: tokenRecords.reduce((s, r) => s + (r.input_cost || 0), 0),
    outputCost: tokenRecords.reduce((s, r) => s + (r.output_cost || 0), 0),
    totalImages: tokenRecords.reduce((s, r) => s + (r.image_count || 0), 0),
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
          <ImageIcon className="w-4 h-4" /> 新建检测任务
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
                <th className="py-3 px-4 text-left">输出模式</th>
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
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-[var(--accent)]/10 text-[var(--accent)]">
                        {OUTPUT_MODE_MAP[task.dag_config?.output_mode || 'detection'] || '检测'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[var(--muted-foreground)] text-xs max-w-[200px] truncate">
                      {task.dag_config?.label_names?.slice(0, 5).join("、") || "-"}{task.dag_config?.label_names && task.dag_config.label_names.length > 5 ? "..." : ""}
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
        {/* Pagination */}
        {!loading && totalTasks > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--outline-variant)]/50">
            <span className="text-xs text-[var(--muted-foreground)]">
              共 {totalTasks} 条记录，第 {currentPage}/{totalPages} 页
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => { setCurrentPage(1); loadTasks(1); }}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--on-surface)] disabled:opacity-30 transition-colors text-xs"
              >
                首页
              </button>
              <button
                onClick={() => { const p = currentPage - 1; setCurrentPage(p); loadTasks(p); }}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--on-surface)] disabled:opacity-30 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {/* Page number buttons */}
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum: number;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }
                return (
                  <button
                    key={pageNum}
                    onClick={() => { setCurrentPage(pageNum); loadTasks(pageNum); }}
                    className={`w-8 h-8 rounded-lg text-xs font-medium transition-colors ${
                      pageNum === currentPage
                        ? "bg-[var(--primary)] text-[var(--on-primary)]"
                        : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--on-surface)]"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
              <button
                onClick={() => { const p = currentPage + 1; setCurrentPage(p); loadTasks(p); }}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--on-surface)] disabled:opacity-30 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => { setCurrentPage(totalPages); loadTasks(totalPages); }}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--on-surface)] disabled:opacity-30 transition-colors text-xs"
              >
                末页
              </button>
            </div>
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
            {/* Modal Header with Tab Switcher */}
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-4">
                <div>
                  <h2 className="text-lg font-semibold">
                    {selectedTask.dag_config?.name || "检测任务详情"}
                  </h2>
                  <p className="text-xs text-[var(--muted-foreground)] mt-1">
                    任务 ID: {selectedTask.id} · 创建时间: {new Date(selectedTask.created_at).toLocaleString("zh-CN")}
                    {selectedTask.dag_config?.output_mode && (
                      <> · 输出模式: {OUTPUT_MODE_MAP[selectedTask.dag_config.output_mode] || selectedTask.dag_config.output_mode}</>
                    )}
                  </p>
                </div>
                {/* Tab Switcher */}
                <div className="flex items-center bg-white/[0.06] rounded-lg p-0.5 ml-2">
                  <button
                    onClick={() => handleTabSwitch('result')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 ${
                      detailTab === 'result'
                        ? 'bg-[var(--primary)] text-white shadow-lg shadow-[var(--primary)]/20'
                        : 'text-[var(--muted-foreground)] hover:text-white/80'
                    }`}
                  >
                    <ScanSearch className="w-3.5 h-3.5" />
                    检测结果
                  </button>
                  <button
                    onClick={() => handleTabSwitch('token')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 ${
                      detailTab === 'token'
                        ? 'bg-[#7C5CFF] text-white shadow-lg shadow-[#7C5CFF]/20'
                        : 'text-[var(--muted-foreground)] hover:text-white/80'
                    }`}
                  >
                    <Coins className="w-3.5 h-3.5" />
                    Token 费用
                  </button>
                </div>
              </div>
              <button
                onClick={() => setSelectedTask(null)}
                className="p-2 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--on-surface)] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content - Tab: Token Usage */}
            {detailTab === 'token' && (
              <div className="space-y-4">
                {tokenLoading ? (
                  <div className="flex items-center justify-center py-20 text-[var(--muted-foreground)]">
                    <Loader2 className="w-5 h-5 animate-spin mr-2" /> 加载Token费用...
                  </div>
                ) : tokenRecords.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-[var(--muted-foreground)]">
                    <Coins className="w-8 h-8 mb-2 opacity-50" />
                    <p className="text-sm">该任务无Token消耗记录</p>
                  </div>
                ) : (
                  <>
                    {/* Token Summary Cards */}
                    <div className="grid grid-cols-4 gap-3">
                      <div className="glass rounded-lg p-3 text-center">
                        <div className="flex items-center justify-center gap-1.5 mb-1">
                          <Zap className="w-3.5 h-3.5 text-[var(--primary)]" />
                          <p className="text-xs text-[var(--muted-foreground)]">总Token</p>
                        </div>
                        <p className="text-lg font-bold text-[var(--primary)]">{tokenSummary.totalTokens.toLocaleString()}</p>
                      </div>
                      <div className="glass rounded-lg p-3 text-center">
                        <div className="flex items-center justify-center gap-1.5 mb-1">
                          <TrendingUp className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <p className="text-xs text-[var(--muted-foreground)]">输入Token</p>
                        </div>
                        <p className="text-lg font-bold text-[var(--accent)]">{tokenSummary.totalInput.toLocaleString()}</p>
                      </div>
                      <div className="glass rounded-lg p-3 text-center">
                        <div className="flex items-center justify-center gap-1.5 mb-1">
                          <BarChart3 className="w-3.5 h-3.5 text-[var(--success)]" />
                          <p className="text-xs text-[var(--muted-foreground)]">输出Token</p>
                        </div>
                        <p className="text-lg font-bold text-[var(--success)]">{tokenSummary.totalOutput.toLocaleString()}</p>
                      </div>
                      <div className="glass rounded-lg p-3 text-center">
                        <div className="flex items-center justify-center gap-1.5 mb-1">
                          <Coins className="w-3.5 h-3.5 text-[#FFB020]" />
                          <p className="text-xs text-[var(--muted-foreground)]">总费用</p>
                        </div>
                        <p className="text-lg font-bold text-[#FFB020]">¥{tokenSummary.totalCost.toFixed(4)}</p>
                      </div>
                    </div>

                    {/* Cost Breakdown */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="glass rounded-xl p-4">
                        <h4 className="text-sm font-semibold text-white/70 mb-3 flex items-center gap-2">
                          <Coins className="w-4 h-4 text-[var(--primary)]" />
                          费用明细
                        </h4>
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-[var(--muted-foreground)]">输入费用</span>
                            <span className="text-sm font-medium text-[var(--accent)]">¥{tokenSummary.inputCost.toFixed(4)}</span>
                          </div>
                          <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                            <div className="h-full bg-[var(--accent)] rounded-full" style={{ width: `${tokenSummary.totalCost > 0 ? (tokenSummary.inputCost / tokenSummary.totalCost) * 100 : 0}%` }} />
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-[var(--muted-foreground)]">输出费用</span>
                            <span className="text-sm font-medium text-[var(--success)]">¥{tokenSummary.outputCost.toFixed(4)}</span>
                          </div>
                          <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                            <div className="h-full bg-[var(--success)] rounded-full" style={{ width: `${tokenSummary.totalCost > 0 ? (tokenSummary.outputCost / tokenSummary.totalCost) * 100 : 0}%` }} />
                          </div>
                          <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between">
                            <span className="text-xs text-white/60">合计</span>
                            <span className="text-sm font-bold text-[#FFB020]">¥{tokenSummary.totalCost.toFixed(4)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="glass rounded-xl p-4">
                        <h4 className="text-sm font-semibold text-white/70 mb-3 flex items-center gap-2">
                          <BarChart3 className="w-4 h-4 text-[var(--success)]" />
                          使用统计
                        </h4>
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-[var(--muted-foreground)]">检测图片数</span>
                            <span className="text-sm font-medium text-white">{tokenSummary.totalImages}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-[var(--muted-foreground)]">Token/图</span>
                            <span className="text-sm font-medium text-[var(--primary)]">
                              {tokenSummary.totalImages > 0 ? Math.round(tokenSummary.totalTokens / tokenSummary.totalImages) : '-'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-[var(--muted-foreground)]">费用/图</span>
                            <span className="text-sm font-medium text-[var(--accent)]">
                              ¥{tokenSummary.totalImages > 0 ? (tokenSummary.totalCost / tokenSummary.totalImages).toFixed(4) : '-'}
                            </span>
                          </div>
                          {tokenRecords[0]?.model_name && (
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-[var(--muted-foreground)]">使用模型</span>
                              <span className="text-sm font-medium text-[var(--primary)]">{tokenRecords[0].model_name}</span>
                            </div>
                          )}
                          {selectedTask.task_type === 'video' && (
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-[var(--muted-foreground)]">检测帧数</span>
                              <span className="text-sm font-medium text-[var(--accent)]">{taskResults.length}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Token Usage Records Table */}
                    <div className="glass rounded-xl p-4">
                      <h4 className="text-sm font-semibold text-white/70 mb-3">消耗记录</h4>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-white/40 text-xs border-b border-white/[0.06]">
                              <th className="text-left py-2 px-3">时间</th>
                              <th className="text-left py-2 px-3">模型</th>
                              <th className="text-left py-2 px-3">输入</th>
                              <th className="text-left py-2 px-3">输出</th>
                              <th className="text-left py-2 px-3">总计</th>
                              <th className="text-left py-2 px-3">图片数</th>
                              <th className="text-left py-2 px-3">费用</th>
                            </tr>
                          </thead>
                          <tbody>
                            {tokenRecords.map((record) => (
                              <tr key={record.id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                                <td className="py-2 px-3 text-white/50 text-xs">
                                  {new Date(record.created_at).toLocaleString("zh-CN")}
                                </td>
                                <td className="py-2 px-3">
                                  <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--primary)]/10 text-[var(--primary)]">
                                    {record.model_name}
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-xs text-[var(--accent)]">
                                  {record.input_tokens.toLocaleString()}
                                </td>
                                <td className="py-2 px-3 text-xs text-[var(--success)]">
                                  {record.output_tokens.toLocaleString()}
                                </td>
                                <td className="py-2 px-3 text-xs font-medium text-white">
                                  {record.total_tokens.toLocaleString()}
                                </td>
                                <td className="py-2 px-3 text-xs text-white/50">
                                  {record.image_count || '-'}
                                </td>
                                <td className="py-2 px-3 text-xs font-medium text-[#FFB020]">
                                  ¥{record.total_cost.toFixed(4)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Modal Content - Tab: Detection Result */}
            {detailTab === 'result' && (
              <>
                {detailLoading ? (
                  <div className="flex items-center justify-center py-20 text-[var(--muted-foreground)]">
                    <Loader2 className="w-5 h-5 animate-spin mr-2" /> 加载检测结果...
                  </div>
                ) : taskResults.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-[var(--muted-foreground)]">
                    <AlertCircle className="w-8 h-8 mb-2 opacity-50" />
                    <p className="text-sm">该任务无检测结果</p>
                  </div>
                ) : selectedTask.task_type === 'video' ? (
                  /* ========= Video Task Report View ========= */
                  <div className="space-y-4">
                    {/* Video Report Summary */}
                    <div className="grid grid-cols-4 gap-3">
                      <div className="glass rounded-lg p-3 text-center">
                        <p className="text-xs text-[var(--muted-foreground)]">总帧数</p>
                        <p className="text-lg font-bold text-[var(--primary)]">{taskResults.length}</p>
                      </div>
                      <div className="glass rounded-lg p-3 text-center">
                        <p className="text-xs text-[var(--muted-foreground)]">关键帧</p>
                        <p className="text-lg font-bold text-[var(--accent)]">{taskResults.filter(r => r.is_keyframe).length}</p>
                      </div>
                      <div className="glass rounded-lg p-3 text-center">
                        <p className="text-xs text-[var(--muted-foreground)]">检测目标</p>
                        <p className="text-lg font-bold text-[var(--success)]">{taskResults.reduce((s, r) => s + r.objects.length, 0)}</p>
                      </div>
                      <div className="glass rounded-lg p-3 text-center">
                        <p className="text-xs text-[var(--muted-foreground)]">告警</p>
                        <p className="text-lg font-bold text-[var(--error)]">{taskResults.reduce((s, r) => s + r.alerts.length, 0)}</p>
                      </div>
                    </div>

                    {/* Frame Timeline Navigation */}
                    <div className="flex items-center gap-2 overflow-x-auto pb-2">
                      {taskResults.map((r, idx) => {
                        const hasAlert = r.alerts.length > 0;
                        const isKey = !!r.is_keyframe;
                        let btnClass = '';
                        if (hasAlert) {
                          btnClass = idx === currentResultIdx
                            ? 'bg-[#FF5757] text-white'
                            : 'bg-[#FF5757]/20 text-[#FF5757] hover:bg-[#FF5757]/30';
                        } else if (isKey) {
                          btnClass = idx === currentResultIdx
                            ? 'bg-[#7C5CFF] text-white'
                            : 'bg-[#7C5CFF]/20 text-[#7C5CFF] hover:bg-[#7C5CFF]/30';
                        } else {
                          btnClass = idx === currentResultIdx
                            ? 'bg-white/20 text-white'
                            : 'bg-white/[0.06] text-white/40 hover:text-white/60';
                        }
                        return (
                          <button
                            key={idx}
                            onClick={() => setCurrentResultIdx(idx)}
                            className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${btnClass}`}
                          >
                            {r.timestamp ?? idx}s
                            {hasAlert && ' ⚠'}
                            {isKey && !hasAlert && ' ★'}
                          </button>
                        );
                      })}
                    </div>

                    {/* Current Frame Detail */}
                    {currentDetailResult && (
                      <>
                        {/* Frame Info */}
                        <div className="glass rounded-xl p-4">
                          <div className="grid grid-cols-4 gap-4 text-sm">
                            <div>
                              <span className="text-[var(--muted-foreground)]">帧序号</span>
                              <p className="text-white font-medium mt-0.5">第 {(currentDetailResult.index ?? currentResultIdx) + 1} 帧</p>
                            </div>
                            <div>
                              <span className="text-[var(--muted-foreground)]">时间戳</span>
                              <p className="text-white font-medium mt-0.5">{currentDetailResult.timestamp ?? currentResultIdx}s</p>
                            </div>
                            <div>
                              <span className="text-[var(--muted-foreground)]">场景</span>
                              <p className="text-white font-medium mt-0.5">{currentDetailResult.scene_type || '未知'}</p>
                            </div>
                            <div>
                              <span className="text-[var(--muted-foreground)]">关键帧</span>
                              <p className={`font-medium mt-0.5 ${currentDetailResult.is_keyframe ? 'text-[#7C5CFF]' : 'text-white/40'}`}>
                                {currentDetailResult.is_keyframe ? '是' : '否'}
                                {currentDetailResult.keyframe_reason && ` · ${currentDetailResult.keyframe_reason}`}
                              </p>
                            </div>
                          </div>
                          {currentDetailResult.matched_labels && currentDetailResult.matched_labels.length > 0 && (
                            <div className="flex gap-2 mt-3">
                              {currentDetailResult.matched_labels.map((l) => (
                                <span key={l} className="text-xs px-2 py-1 rounded bg-[#7C5CFF]/20 text-[#7C5CFF]">{l}</span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Frame Image with Bounding Boxes */}
                        <div className="glass rounded-xl p-4">
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-semibold text-white/70">
                              帧画面
                              {currentDetailResult.objects.length > 0 && (
                                <span className="ml-2 text-[#62FAD3]">识别 {currentDetailResult.objects.length} 个目标</span>
                              )}
                            </h3>
                            {currentDetailResult.original_image && (
                              <button
                                onClick={() => setZoomImage(currentDetailResult.original_image!)}
                                className="text-xs text-[#69E7FF] hover:underline"
                              >
                                放大查看
                              </button>
                            )}
                          </div>
                          <div
                            className="relative cursor-zoom-in"
                            onDoubleClick={() => {
                              if (currentDetailResult.original_image) setZoomImage(currentDetailResult.original_image);
                            }}
                          >
                            {currentDetailResult.original_image ? (
                              <img
                                src={currentDetailResult.original_image}
                                alt={`帧${(currentDetailResult.index ?? currentResultIdx) + 1}`}
                                className="w-full h-auto rounded-lg"
                              />
                            ) : (
                              <div className="flex items-center justify-center h-48 text-[var(--muted-foreground)] text-sm">
                                无帧图像
                              </div>
                            )}
                            {/* Bounding Box Overlay */}
                            {currentDetailResult.original_image && currentDetailResult.objects.length > 0 && (
                              <div className="absolute inset-0 pointer-events-none">
                                {currentDetailResult.objects.map((obj: DetectionObject, i: number) => {
                                  const color = obj.color || '#7C5CFF';
                                  const hasBbox = obj.bbox && obj.bbox.width > 0 && obj.bbox.height > 0;
                                  if (hasBbox) {
                                    const { x, y, width: w, height: h } = obj.bbox;
                                    return (
                                      <div key={i} className="absolute" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}>
                                        <div className="w-full h-full rounded-sm" style={{ border: `2px solid ${color}`, boxShadow: `0 0 8px ${color}60`, backgroundColor: `${color}10` }} />
                                        <div className="absolute -top-6 left-0 px-1.5 py-0.5 rounded text-[11px] font-medium whitespace-nowrap leading-tight" style={{ backgroundColor: color, color: '#fff', boxShadow: `0 1px 4px ${color}80` }}>
                                          {obj.label} {Math.round(obj.confidence * 100)}%
                                        </div>
                                      </div>
                                    );
                                  }
                                  return (
                                    <div key={i} className="absolute" style={{ left: '50%', top: `${30 + i * 10}%`, transform: 'translateX(-50%)' }}>
                                      <div className="px-2 py-1 rounded text-xs font-medium whitespace-nowrap" style={{ backgroundColor: color, color: '#fff', boxShadow: `0 2px 6px ${color}80` }}>
                                        {obj.label} {Math.round(obj.confidence * 100)}%
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                          {/* Object color legend */}
                          {currentDetailResult.objects.length > 0 && (
                            <div className="flex flex-wrap gap-3 mt-3">
                              {(() => {
                                const labelMap = new Map<string, { color: string; count: number }>();
                                currentDetailResult.objects.forEach((obj: DetectionObject) => {
                                  const existing = labelMap.get(obj.label);
                                  if (existing) existing.count++;
                                  else labelMap.set(obj.label, { color: obj.color || '#7C5CFF', count: 1 });
                                });
                                return Array.from(labelMap.entries()).map(([label, data]) => (
                                  <div key={label} className="flex items-center gap-1.5 text-xs">
                                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: data.color }} />
                                    <span className="text-white/60">{label}({data.count})</span>
                                  </div>
                                ));
                              })()}
                            </div>
                          )}
                        </div>

                        {/* Alerts */}
                        {currentDetailResult.alerts.length > 0 && (
                          <div className="p-4 rounded-xl border border-[#FF5757]/30 bg-[#FF5757]/5">
                            <p className="text-xs font-medium text-[#FF5757] mb-2">⚠ 告警信息</p>
                            {currentDetailResult.alerts.map((alert: string, i: number) => (
                              <p key={i} className="text-xs text-[#FF5757]/80">{alert}</p>
                            ))}
                          </div>
                        )}

                        {/* Objects Detail Table */}
                        {currentDetailResult.objects.length > 0 && (
                          <div className="glass rounded-xl p-4">
                            <h3 className="text-sm font-semibold text-white/70 mb-3">检测目标详情</h3>
                            <div className="overflow-x-auto">
                              <table className="w-full text-sm">
                                <thead>
                                  <tr className="text-white/40 border-b border-white/[0.06]">
                                    <th className="text-left py-2 px-3">标签</th>
                                    <th className="text-left py-2 px-3">置信度</th>
                                    <th className="text-left py-2 px-3">位置</th>
                                    <th className="text-left py-2 px-3">属性</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {currentDetailResult.objects.map((obj: DetectionObject, i: number) => (
                                    <tr key={i} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                                      <td className="py-2 px-3">
                                        <span className="inline-flex items-center gap-1.5">
                                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: obj.color || '#7C5CFF' }} />
                                          <span className="text-white">{obj.label}</span>
                                        </span>
                                      </td>
                                      <td className="py-2 px-3">
                                        <span className="text-[#62FAD3]">{Math.round(obj.confidence * 100)}%</span>
                                      </td>
                                      <td className="py-2 px-3 text-white/50 text-xs">
                                        {obj.bbox && obj.bbox.width > 0 ? `(${obj.bbox.x.toFixed(1)}%, ${obj.bbox.y.toFixed(1)}%)` : '-'}
                                      </td>
                                      <td className="py-2 px-3 text-white/50 text-xs max-w-[150px] truncate">
                                        {obj.attributes || '-'}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  /* ========= Image Task View (original) ========= */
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
                        {/* Environment & Analysis */}
                        {(currentDetailResult.environment || currentDetailResult.analysis) && (
                          <div className="grid grid-cols-2 gap-4">
                            {currentDetailResult.environment && (
                              <div className="glass rounded-xl p-4">
                                <div className="flex items-center gap-2 mb-2">
                                  <ScanSearch className="w-4 h-4 text-[var(--primary)]" />
                                  <h4 className="text-sm font-semibold">环境描述</h4>
                                </div>
                                <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">{currentDetailResult.environment}</p>
                              </div>
                            )}
                            {currentDetailResult.analysis && (
                              <div className="glass rounded-xl p-4">
                                <div className="flex items-center gap-2 mb-2">
                                  <ScanSearch className="w-4 h-4 text-[var(--accent)]" />
                                  <h4 className="text-sm font-semibold">整体分析</h4>
                                </div>
                                <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">{currentDetailResult.analysis}</p>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Original vs Annotated Comparison */}
                        <div className="grid grid-cols-2 gap-4">
                          {/* Original Image */}
                          <div className="rounded-xl overflow-hidden border border-[var(--outline-variant)]">
                            <div className="px-3 py-2 bg-[var(--muted)]/50 flex items-center gap-2">
                              <ImageIcon className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
                              <span className="text-xs font-medium">原图</span>
                              {currentDetailResult.original_image && (
                                <button
                                  onClick={() => setZoomImage(currentDetailResult.original_image!)}
                                  className="ml-auto p-1 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--primary)]"
                                  title="放大查看"
                                >
                                  <Maximize2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <div className="bg-[var(--muted)]/20">
                              {currentDetailResult.original_image ? (
                                <img
                                  src={currentDetailResult.original_image}
                                  alt="原图"
                                  className="w-full h-auto cursor-zoom-in"
                                  onClick={() => setZoomImage(currentDetailResult.original_image!)}
                                />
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
                                <span className="ml-1 text-xs text-[var(--success)] font-medium">
                                  识别 {currentDetailResult.objects.length} 个目标
                                </span>
                              )}
                              {currentDetailResult.original_image && currentDetailResult.objects.length > 0 && (
                                <button
                                  onClick={() => setZoomImage(currentDetailResult.original_image!)}
                                  className="ml-auto p-1 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--primary)]"
                                  title="放大查看"
                                >
                                  <Maximize2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <div className="bg-[var(--muted)]/20">
                              {currentDetailResult.original_image && currentDetailResult.objects.length > 0 ? (
                                <div className="relative">
                                  <img
                                    src={currentDetailResult.original_image}
                                    alt="检测结果"
                                    className="w-full h-auto cursor-zoom-in"
                                    onClick={() => setZoomImage(currentDetailResult.original_image!)}
                                  />
                                  {renderAnnotationOverlay(currentDetailResult)}
                                </div>
                              ) : currentDetailResult.original_image ? (
                                <img
                                  src={currentDetailResult.original_image}
                                  alt="检测结果"
                                  className="w-full h-auto opacity-50 cursor-zoom-in"
                                  onClick={() => setZoomImage(currentDetailResult.original_image!)}
                                />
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
                                      <th className="pb-2 text-left">观察</th>
                                      <th className="pb-2 text-left">推测</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {currentDetailResult.objects.map((obj: DetectionObject, i: number) => (
                                      <tr key={i} className="border-b border-[var(--outline-variant)]/50">
                                        <td className="py-1.5">
                                          <span className="flex items-center gap-1.5">
                                            <span
                                              className="w-2 h-2 rounded-full shrink-0"
                                              style={{ backgroundColor: obj.color || "#7C5CFF" }}
                                            />
                                            {obj.label}
                                          </span>
                                        </td>
                                        <td className="py-1.5">
                                          <span className={`font-medium ${(obj.confidence * 100) >= 70 ? "text-[var(--success)]" : "text-[var(--warning)]"}`}>
                                            {Math.round(obj.confidence * 100)}%
                                          </span>
                                        </td>
                                        <td className="py-1.5 text-[var(--muted-foreground)] max-w-[120px] truncate">{obj.observation || obj.attributes || "-"}</td>
                                        <td className="py-1.5 text-[var(--muted-foreground)] max-w-[120px] truncate">{obj.inference || "-"}</td>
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
              </>
            )}
          </div>
        </div>
      )}

      {/* Zoom Modal */}
      {zoomImage && (
        <div
          className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center cursor-zoom-out"
          onClick={() => setZoomImage(null)}
        >
          <img
            src={zoomImage}
            alt="放大查看"
            className="max-w-[95vw] max-h-[95vh] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            onClick={() => setZoomImage(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-black/50 text-white hover:bg-black/70"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
      )}
    </div>
  );
}
