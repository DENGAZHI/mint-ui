"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Brain,
  LayoutDashboard,
  ScanSearch,
  ListChecks,
  ChartBar,
  Flame,
  Boxes,
  ShieldCheck,
  Tags,
  Workflow,
  PlayCircle,
  Bell,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_SECTIONS = [
  {
    label: null,
    items: [
      { href: "/", label: "工作台", icon: LayoutDashboard },
    ],
  },
  {
    label: "智能预检",
    items: [
      { href: "/upload-detect", label: "上传检测", icon: ScanSearch },
      { href: "/detect-tasks", label: "检测任务", icon: ListChecks },
      { href: "/data-center", label: "数据中心", icon: ChartBar },
    ],
  },
  {
    label: "模型训练",
    items: [
      { href: "/training-tasks", label: "训练任务", icon: Flame },
      { href: "/model-library", label: "模型库", icon: Boxes },
    ],
  },
  {
    label: "验证平台",
    items: [
      { href: "/validation", label: "模型验证", icon: ShieldCheck },
    ],
  },
  {
    label: "标签系统",
    items: [
      { href: "/label-management", label: "标签管理", icon: Tags },
    ],
  },
  {
    label: "智能工作流",
    items: [
      { href: "/workflow-designer", label: "流程设计器", icon: Workflow },
      { href: "/workflow-instances", label: "流程实例", icon: PlayCircle },
    ],
  },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-50 h-14 flex items-center justify-between px-5 glass-strong">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center">
            <Brain className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-base text-glow-primary">
            SAIDA 算法调度平台
          </span>
        </div>
        <div className="flex items-center gap-4">
          <button className="relative p-2 rounded-lg hover:bg-[var(--muted)] transition-colors">
            <Bell className="w-4 h-4 text-[var(--muted-foreground)]" />
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[var(--destructive)]" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center text-xs font-bold text-white">
              管
            </div>
            <span className="text-sm text-[var(--muted-foreground)]">管理员</span>
          </div>
        </div>
      </header>

      <div className="flex" style={{ height: "calc(100vh - 3.5rem)" }}>
        {/* 侧边栏 */}
        <aside className="w-56 shrink-0 bg-[var(--surface-container-lowest)] overflow-y-auto border-r border-[var(--outline-variant)]">
          <div className="p-3 space-y-1">
            {NAV_SECTIONS.map((section) => (
              <div key={section.label ?? "root"} className="mb-1">
                {section.label && (
                  <div className="px-3 py-1.5 text-xs font-semibold text-[var(--muted-foreground)]/60 uppercase tracking-wider">
                    {section.label}
                  </div>
                )}
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                        isActive
                          ? "nav-active"
                          : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                      )}
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </aside>

        {/* 主内容区 */}
        <main className="flex-1 min-w-0 overflow-y-auto bg-[var(--background)] p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
