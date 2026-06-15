"use client";

import React, { useEffect, useState } from "react";
import { Brain, ImagePlus, Video, Activity, TrendingUp, Clock } from "lucide-react";
import { algorithmApi, historyApi, initData } from "@/lib/api";

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  color: string;
  bgColor: string;
}

function StatCard({ icon, label, value, color, bgColor }: StatCardProps) {
  return (
    <div className="bg-white rounded-xl border border-[var(--border)] p-5 card-hover">
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-10 h-10 rounded-lg ${bgColor} flex items-center justify-center`}>
          <span className={color}>{icon}</span>
        </div>
        <span className="text-sm text-[var(--muted-foreground)]">{label}</span>
      </div>
      <p className="text-2xl font-semibold text-[var(--foreground)]">{value}</p>
    </div>
  );
}

interface AlgorithmItem {
  name: string;
  algorithm_type: string;
  run_mode: string;
  is_enabled: boolean;
  priority: number;
}

interface TaskItem {
  id: string;
  task_type: string;
  status: string;
  protocol_type?: string;
  created_at: string;
}

export default function DashboardPage() {
  const [algoCount, setAlgoCount] = useState(0);
  const [enabledCount, setEnabledCount] = useState(0);
  const [taskCount, setTaskCount] = useState(0);
  const [recentTasks, setRecentTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        await initData();
        const [algos, history] = await Promise.all([
          algorithmApi.list(),
          historyApi.list({ page: 1, page_size: 5 }),
        ]);

        const algoList = algos as unknown as AlgorithmItem[];
        setAlgoCount(algoList.length);
        setEnabledCount(algoList.filter((a) => a.is_enabled).length);
        setTaskCount(history.total);
        setRecentTasks((history.tasks as unknown as TaskItem[]) || []);
      } catch (err) {
        console.error("加载数据失败:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const statusMap: Record<string, { label: string; color: string }> = {
    running: { label: "运行中", color: "text-[var(--success)]" },
    completed: { label: "已完成", color: "text-[var(--primary)]" },
    stopped: { label: "已停止", color: "text-[var(--warning)]" },
    failed: { label: "失败", color: "text-[var(--destructive)]" },
    pending: { label: "等待中", color: "text-[var(--muted-foreground)]" },
  };

  const typeMap: Record<string, { label: string; icon: React.ReactNode }> = {
    image: { label: "图片任务", icon: <ImagePlus className="w-4 h-4" /> },
    video: { label: "视频任务", icon: <Video className="w-4 h-4" /> },
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div>
        <h1 className="text-xl font-semibold text-[var(--foreground)]">调度概览</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">算法调度平台运行状态总览</p>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<Brain className="w-5 h-5" />}
          label="已注册算法"
          value={loading ? "..." : algoCount}
          color="text-[var(--primary)]"
          bgColor="bg-blue-50"
        />
        <StatCard
          icon={<Activity className="w-5 h-5" />}
          label="已启用算法"
          value={loading ? "..." : enabledCount}
          color="text-[var(--success)]"
          bgColor="bg-emerald-50"
        />
        <StatCard
          icon={<TrendingUp className="w-5 h-5" />}
          label="任务总数"
          value={loading ? "..." : taskCount}
          color="text-[var(--warning)]"
          bgColor="bg-amber-50"
        />
        <StatCard
          icon={<Clock className="w-5 h-5" />}
          label="今日任务"
          value={loading ? "..." : recentTasks.length}
          color="text-purple-600"
          bgColor="bg-purple-50"
        />
      </div>

      {/* 最近任务 */}
      <div className="bg-white rounded-xl border border-[var(--border)] p-5">
        <h2 className="text-base font-semibold text-[var(--foreground)] mb-4">最近任务</h2>
        {recentTasks.length === 0 ? (
          <div className="text-center py-12 text-[var(--muted-foreground)]">
            <Clock className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-sm">暂无任务记录</p>
            <p className="text-xs mt-1">开始图片检测或视频流分析后，任务将在此展示</p>
          </div>
        ) : (
          <div className="space-y-3">
            {recentTasks.map((task) => {
              const status = statusMap[task.status] || statusMap.pending;
              const typeInfo = typeMap[task.task_type] || typeMap.image;
              return (
                <div
                  key={task.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-[var(--muted)] hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-[var(--muted-foreground)]">{typeInfo.icon}</span>
                    <div>
                      <p className="text-sm font-medium text-[var(--foreground)]">
                        {typeInfo.label}
                      </p>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        ID: {task.id.slice(0, 8)}...
                        {task.protocol_type && ` | ${task.protocol_type.toUpperCase()}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-medium ${status.color}`}>
                      {status.label}
                    </span>
                    <span className="text-xs text-[var(--muted-foreground)]">
                      {new Date(task.created_at).toLocaleString("zh-CN", {
                        month: "2-digit",
                        day: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 快速入口 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <a
          href="/algorithms"
          className="bg-white rounded-xl border border-[var(--border)] p-5 card-hover flex items-center gap-4 group"
        >
          <div className="w-12 h-12 rounded-lg bg-blue-50 flex items-center justify-center group-hover:bg-blue-100 transition-colors">
            <Brain className="w-6 h-6 text-[var(--primary)]" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--foreground)]">算法管理</p>
            <p className="text-xs text-[var(--muted-foreground)]">配置和调度算法</p>
          </div>
        </a>
        <a
          href="/image-detect"
          className="bg-white rounded-xl border border-[var(--border)] p-5 card-hover flex items-center gap-4 group"
        >
          <div className="w-12 h-12 rounded-lg bg-emerald-50 flex items-center justify-center group-hover:bg-emerald-100 transition-colors">
            <ImagePlus className="w-6 h-6 text-[var(--success)]" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--foreground)]">图片智能检测</p>
            <p className="text-xs text-[var(--muted-foreground)]">多模态AI识别各类场景</p>
          </div>
        </a>
        <a
          href="/video-stream"
          className="bg-white rounded-xl border border-[var(--border)] p-5 card-hover flex items-center gap-4 group"
        >
          <div className="w-12 h-12 rounded-lg bg-amber-50 flex items-center justify-center group-hover:bg-amber-100 transition-colors">
            <Video className="w-6 h-6 text-[var(--warning)]" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--foreground)]">视频流分析</p>
            <p className="text-xs text-[var(--muted-foreground)]">接入RTSP/国标视频流</p>
          </div>
        </a>
      </div>
    </div>
  );
}
