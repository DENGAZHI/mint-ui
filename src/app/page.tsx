"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ScanSearch,
  Flame,
  Boxes,
  Tags,
  Activity,
  Cpu,
  HardDrive,
  Upload,
  Brain,
  ShieldCheck,
  Workflow,
  BookOpen,
  Clock,
  CheckCircle2,
  AlertTriangle,
  PlayCircle,
} from "lucide-react";

interface Stat {
  label: string;
  value: string;
  icon: React.ElementType;
  color: string;
  glow: string;
}

const STATS: Stat[] = [
  { label: "检测任务", value: "1,284", icon: ScanSearch, color: "text-[var(--primary)]", glow: "shadow-[0_0_16px_rgba(124,92,255,0.2)]" },
  { label: "训练模型", value: "23", icon: Flame, color: "text-[var(--accent)]", glow: "shadow-[0_0_16px_rgba(105,231,255,0.2)]" },
  { label: "数据集", value: "156", icon: Boxes, color: "text-[var(--success)]", glow: "shadow-[0_0_16px_rgba(98,250,211,0.2)]" },
  { label: "标签类别", value: "89", icon: Tags, color: "text-[var(--warning)]", glow: "shadow-[0_0_16px_rgba(255,209,102,0.2)]" },
];

const QUICK_ACTIONS = [
  { label: "创建检测任务", icon: ScanSearch, href: "/upload-detect" },
  { label: "上传数据", icon: Upload, href: "/upload-detect" },
  { label: "训练模型", icon: Brain, href: "/training-tasks" },
  { label: "验证模型", icon: ShieldCheck, href: "/validation" },
  { label: "设计工作流", icon: Workflow, href: "/workflow-designer" },
  { label: "查看API文档", icon: BookOpen, href: "#" },
];

interface Activity {
  id: string;
  action: string;
  user: string;
  time: string;
  status: "success" | "running" | "warning";
}

const RECENT_ACTIVITIES: Activity[] = [
  { id: "1", action: "缺陷检测任务完成", user: "张工", time: "5分钟前", status: "success" },
  { id: "2", action: "YOLOv8模型训练中", user: "李研", time: "23分钟前", status: "running" },
  { id: "3", action: "数据集上传完成", user: "王数", time: "1小时前", status: "success" },
  { id: "4", action: "模型验证审核", user: "赵测", time: "2小时前", status: "warning" },
  { id: "5", action: "工作流发布成功", user: "钱流", time: "3小时前", status: "success" },
];

const STATUS_MAP = {
  success: { icon: CheckCircle2, color: "text-[var(--success)]", label: "完成" },
  running: { icon: PlayCircle, color: "text-[var(--accent)]", label: "进行中" },
  warning: { icon: AlertTriangle, color: "text-[var(--warning)]", label: "待审核" },
};

interface ResourceUsage {
  label: string;
  value: number;
  color: string;
}

const RESOURCES: ResourceUsage[] = [
  { label: "CPU", value: 67, color: "#7C5CFF" },
  { label: "GPU", value: 82, color: "#69E7FF" },
  { label: "内存", value: 54, color: "#62FAD3" },
];

export default function DashboardPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  return (
    <div className="space-y-6">
      {/* 统计卡片 */}
      <div className="grid grid-cols-4 gap-4">
        {STATS.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className={`glass rounded-xl p-5 card-hover ${stat.glow}`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-[var(--muted-foreground)]">{stat.label}</p>
                  <p className="text-2xl font-bold mt-1">{stat.value}</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[var(--muted)] flex items-center justify-center">
                  <Icon className={`w-5 h-5 ${stat.color}`} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-4">
        {/* 资源监控 */}
        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-[var(--primary)]" />
            资源监控
          </h3>
          <div className="space-y-4">
            {RESOURCES.map((res) => (
              <div key={res.label}>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="text-[var(--muted-foreground)]">{res.label}</span>
                  <span className="font-medium">{res.value}%</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--muted)]">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${res.value}%`, backgroundColor: res.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 最近活动 */}
        <div className="glass rounded-xl p-5 col-span-2">
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--primary)]" />
            最近活动
          </h3>
          <div className="space-y-3">
            {RECENT_ACTIVITIES.map((activity) => {
              const statusInfo = STATUS_MAP[activity.status];
              const StatusIcon = statusInfo.icon;
              return (
                <div key={activity.id} className="flex items-center justify-between py-2 border-b border-[var(--outline-variant)] last:border-0">
                  <div className="flex items-center gap-3">
                    <StatusIcon className={`w-4 h-4 ${statusInfo.color} ${activity.status === "running" ? "animate-pulse-glow" : ""}`} />
                    <div>
                      <p className="text-sm font-medium">{activity.action}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">{activity.user} · {activity.time}</p>
                    </div>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full bg-[var(--muted)] ${statusInfo.color}`}>
                    {statusInfo.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 快速操作 */}
      <div className="glass rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-4">快速操作</h3>
        <div className="grid grid-cols-6 gap-3">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.label}
                href={action.href}
                className="flex flex-col items-center gap-2 p-4 rounded-lg bg-[var(--muted)] hover:bg-[var(--surface-container-high)] transition-colors card-hover"
              >
                <Icon className="w-5 h-5 text-[var(--primary)]" />
                <span className="text-xs text-[var(--muted-foreground)]">{action.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
