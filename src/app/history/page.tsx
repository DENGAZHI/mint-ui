"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Clock,
  ImagePlus,
  Video,
  ChevronRight,
  X,
  Loader2,
  Eye,
} from "lucide-react";
import { historyApi, initData } from "@/lib/api";

interface Task {
  id: string;
  task_type: string;
  status: string;
  protocol_type?: string;
  stream_url?: string;
  frame_interval?: number;
  dag_config?: Record<string, unknown>;
  created_at: string;
  updated_at?: string;
  stopped_at?: string;
  gb_params?: Record<string, unknown>;
}

interface TaskResult {
  id: string;
  frame_index: number | null;
  timestamp: string;
  algorithm_name: string;
  detection_result: Record<string, unknown>;
  annotated_image?: string;
}

const STATUS_MAP: Record<string, { label: string; color: string; bgColor: string }> = {
  running: { label: "运行中", color: "text-[var(--success)]", bgColor: "bg-emerald-50" },
  completed: { label: "已完成", color: "text-[var(--primary)]", bgColor: "bg-blue-50" },
  stopped: { label: "已停止", color: "text-[var(--warning)]", bgColor: "bg-amber-50" },
  failed: { label: "失败", color: "text-[var(--destructive)]", bgColor: "bg-red-50" },
  pending: { label: "等待中", color: "text-[var(--muted-foreground)]", bgColor: "bg-gray-50" },
};

const PROTOCOL_LABELS: Record<string, string> = {
  rtsp: "RTSP",
  hls: "HLS",
  "http-flv": "HTTP-FLV",
  local: "本地文件",
  gb28181: "国标 GB28181",
};

export default function HistoryPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [taskTypeFilter, setTaskTypeFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);

  // 详情弹窗
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [detailResults, setDetailResults] = useState<TaskResult[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedResultIdx, setSelectedResultIdx] = useState(0);

  const loadHistory = useCallback(async () => {
    try {
      const data = await historyApi.list({
        task_type: taskTypeFilter || undefined,
        page,
        page_size: 10,
      });
      setTasks((data.tasks as unknown as Task[]) || []);
      setTotal(data.total);
    } catch (err) {
      console.error("加载历史失败:", err);
    } finally {
      setLoading(false);
    }
  }, [taskTypeFilter, page]);

  useEffect(() => {
    initData().catch(() => {});
    loadHistory();
  }, [loadHistory]);

  const openDetail = async (task: Task) => {
    setDetailTask(task);
    setDetailOpen(true);
    setDetailLoading(true);
    setSelectedResultIdx(0);
    try {
      const data = await historyApi.detail(task.id);
      setDetailResults((data.results as unknown as TaskResult[]) || []);
    } catch (err) {
      console.error("加载详情失败:", err);
    } finally {
      setDetailLoading(false);
    }
  };

  const totalPages = Math.ceil(total / 10);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[var(--foreground)]">任务历史</h1>
          <p className="text-sm text-[var(--muted-foreground)] mt-1">
            查看所有图片检测和视频流分析的历史记录
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={taskTypeFilter}
            onChange={(e) => {
              setTaskTypeFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
          >
            <option value="">全部类型</option>
            <option value="image">图片任务</option>
            <option value="video">视频任务</option>
          </select>
          <span className="text-xs text-[var(--muted-foreground)]">共 {total} 条</span>
        </div>
      </div>

      {/* 任务列表 */}
      <div className="bg-white rounded-xl border border-[var(--border)] overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-[var(--muted-foreground)]">
            <Loader2 className="w-6 h-6 mx-auto animate-spin mb-2" />
            <p className="text-sm">加载中...</p>
          </div>
        ) : tasks.length === 0 ? (
          <div className="p-12 text-center text-[var(--muted-foreground)]">
            <Clock className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-sm">暂无任务记录</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--muted)]">
                    <th className="text-left text-xs font-medium text-[var(--muted-foreground)] px-4 py-3">类型</th>
                    <th className="text-left text-xs font-medium text-[var(--muted-foreground)] px-4 py-3">任务 ID</th>
                    <th className="text-left text-xs font-medium text-[var(--muted-foreground)] px-4 py-3">协议</th>
                    <th className="text-left text-xs font-medium text-[var(--muted-foreground)] px-4 py-3">状态</th>
                    <th className="text-left text-xs font-medium text-[var(--muted-foreground)] px-4 py-3">创建时间</th>
                    <th className="text-center text-xs font-medium text-[var(--muted-foreground)] px-4 py-3">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((task) => {
                    const statusInfo = STATUS_MAP[task.status] || STATUS_MAP.pending;
                    const isImage = task.task_type === "image";
                    return (
                      <tr
                        key={task.id}
                        className="border-b border-[var(--border)] last:border-0 hover:bg-gray-50 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {isImage ? (
                              <ImagePlus className="w-4 h-4 text-[var(--primary)]" />
                            ) : (
                              <Video className="w-4 h-4 text-[var(--warning)]" />
                            )}
                            <span className="text-sm text-[var(--foreground)]">
                              {isImage ? "图片任务" : "视频任务"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-sm font-mono text-[var(--muted-foreground)]">
                            {task.id.slice(0, 12)}...
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {task.protocol_type ? (
                            <span className="text-xs font-medium text-[var(--foreground)]">
                              {PROTOCOL_LABELS[task.protocol_type] || task.protocol_type}
                            </span>
                          ) : (
                            <span className="text-xs text-[var(--muted-foreground)]">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${statusInfo.color} ${statusInfo.bgColor}`}>
                            {statusInfo.label}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-xs text-[var(--muted-foreground)]">
                            {new Date(task.created_at).toLocaleString("zh-CN", {
                              month: "2-digit",
                              day: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                            })}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => openDetail(task)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium text-[var(--primary)] hover:bg-blue-50 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            查看
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* 分页 */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 px-4 py-3 border-t border-[var(--border)]">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-3 py-1 text-xs rounded border border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)] disabled:opacity-50"
                >
                  上一页
                </button>
                <span className="text-xs text-[var(--muted-foreground)]">
                  第 {page} / {totalPages} 页
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="px-3 py-1 text-xs rounded border border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)] disabled:opacity-50"
                >
                  下一页
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* 详情弹窗 */}
      {detailOpen && detailTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
              <div>
                <h2 className="text-base font-semibold text-[var(--foreground)]">任务详情</h2>
                <p className="text-xs text-[var(--muted-foreground)] mt-0.5 font-mono">
                  ID: {detailTask.id}
                </p>
              </div>
              <button
                onClick={() => setDetailOpen(false)}
                className="p-1.5 rounded hover:bg-[var(--muted)]"
              >
                <X className="w-4 h-4 text-[var(--muted-foreground)]" />
              </button>
            </div>

            {/* 任务信息 */}
            <div className="px-5 py-3 border-b border-[var(--border)] bg-[var(--muted)]">
              <div className="flex flex-wrap gap-4 text-xs">
                <div>
                  <span className="text-[var(--muted-foreground)]">类型: </span>
                  <span className="text-[var(--foreground)] font-medium">
                    {detailTask.task_type === "image" ? "图片任务" : "视频任务"}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--muted-foreground)]">状态: </span>
                  <span className={`font-medium ${STATUS_MAP[detailTask.status]?.color || ""}`}>
                    {STATUS_MAP[detailTask.status]?.label || detailTask.status}
                  </span>
                </div>
                {detailTask.protocol_type && (
                  <div>
                    <span className="text-[var(--muted-foreground)]">协议: </span>
                    <span className="text-[var(--foreground)] font-medium">
                      {PROTOCOL_LABELS[detailTask.protocol_type] || detailTask.protocol_type}
                    </span>
                  </div>
                )}
                <div>
                  <span className="text-[var(--muted-foreground)]">创建: </span>
                  <span className="text-[var(--foreground)]">
                    {new Date(detailTask.created_at).toLocaleString("zh-CN")}
                  </span>
                </div>
                {detailTask.dag_config && (
                  <div>
                    <span className="text-[var(--muted-foreground)]">链路: </span>
                    <span className="text-[var(--foreground)] font-medium">
                      {(detailTask.dag_config as Record<string, unknown>).name as string || "-"}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* 结果列表 */}
            <div className="flex-1 overflow-y-auto p-5">
              {detailLoading ? (
                <div className="text-center py-8">
                  <Loader2 className="w-6 h-6 mx-auto animate-spin text-[var(--primary)]" />
                </div>
              ) : detailResults.length === 0 ? (
                <div className="text-center py-8 text-[var(--muted-foreground)]">
                  <p className="text-sm">暂无检测结果</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {detailResults.map((result, idx) => (
                    <div key={result.id} className="p-4 rounded-lg border border-[var(--border)] hover:bg-gray-50 transition-colors">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)]" />
                          <span className="text-sm font-medium text-[var(--foreground)]">
                            {result.algorithm_name}
                          </span>
                          {result.frame_index !== null && (
                            <span className="text-xs text-[var(--muted-foreground)] font-mono">
                              Frame #{result.frame_index}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-[var(--muted-foreground)]">
                          {result.timestamp ? new Date(result.timestamp).toLocaleTimeString("zh-CN") : ""}
                        </span>
                      </div>
                      {result.detection_result && (
                        <pre className="text-xs text-[var(--muted-foreground)] bg-[var(--muted)] rounded-lg p-3 overflow-x-auto whitespace-pre-wrap ml-6">
                          {JSON.stringify(result.detection_result, null, 2)}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
