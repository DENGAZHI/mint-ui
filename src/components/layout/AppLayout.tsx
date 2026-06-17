"use client";
import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
    Brain,
    LayoutDashboard,
    ScanSearch,
    ListChecks,
    ChartBar,
    Boxes,
    Tags,
    Bell,
    Coins,
    User,
    CheckCircle2,
    Clock,
    AlertCircle,
    Loader2,
    Image as ImageIcon,
    Video,
    X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

interface TaskNotification {
    id: string;
    task_type: string;
    status: string;
    dag_config: {
        name?: string;
        label_names?: string[];
        output_mode?: string;
    } | null;
    created_at: string;
    result_count?: number;
}

const NAV_SECTIONS = [{
    label: null,
    items: [{
        href: "/",
        label: "工作台",
        icon: LayoutDashboard
    }]
}, {
    label: "智能预检",
    items: [{
        href: "/upload-detect",
        label: "上传检测",
        icon: ScanSearch
    }, {
        href: "/detect-tasks",
        label: "检测任务",
        icon: ListChecks
    }, {
        href: "/data-center",
        label: "数据中心",
        icon: ChartBar
    }]
}, {
    label: "标签系统",
    items: [{
        href: "/label-management",
        label: "标签管理",
        icon: Tags
    }]
}, {
    label: "模型管理",
    items: [{
        href: "/model-management",
        label: "模型配置",
        icon: Boxes
    }, {
        href: "/token-usage",
        label: "用量统计",
        icon: Coins
    }]
}];

function formatTimeAgo(dateStr: string): string {
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "刚刚";
    if (diffMin < 60) return `${diffMin}分钟前`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `${diffH}小时前`;
    const diffD = Math.floor(diffH / 24);
    if (diffD < 7) return `${diffD}天前`;
    return date.toLocaleDateString("zh-CN");
}

function getStatusIcon(status: string) {
    switch (status) {
        case "completed":
            return <CheckCircle2 className="w-3.5 h-3.5 text-[#62FAD3]" />;
        case "running":
            return <Loader2 className="w-3.5 h-3.5 text-[#69E7FF] animate-spin" />;
        case "failed":
            return <AlertCircle className="w-3.5 h-3.5 text-[#FF5757]" />;
        default:
            return <Clock className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />;
    }
}

function getStatusText(status: string): string {
    switch (status) {
        case "completed": return "已完成";
        case "running": return "处理中";
        case "failed": return "失败";
        case "pending": return "等待中";
        default: return status;
    }
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();

    const [user, setUser] = useState<{
        email?: string;
        id?: string;
        created_at?: string;
    } | null>(null);

    const [loading, setLoading] = useState(true);
    const [notifOpen, setNotifOpen] = useState(false);
    const [notifications, setNotifications] = useState<TaskNotification[]>([]);
    const [notifLoading, setNotifLoading] = useState(false);
    const [hasRecentNotif, setHasRecentNotif] = useState(false);
    const notifRef = useRef<HTMLDivElement>(null);

    // Close notification on outside click
    useEffect(() => {
        function handleClick(e: MouseEvent) {
            if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
                setNotifOpen(false);
            }
        }
        if (notifOpen) {
            document.addEventListener("mousedown", handleClick);
            return () => document.removeEventListener("mousedown", handleClick);
        }
    }, [notifOpen]);

    // Fetch notifications when dropdown opens
    useEffect(() => {
        if (!notifOpen) return;
        setNotifLoading(true);
        fetch("/api/history?page_size=10")
            .then(r => r.json())
            .then(data => {
                if (data.success) {
                    setNotifications(data.data.tasks as TaskNotification[]);
                }
            })
            .catch(() => {})
            .finally(() => setNotifLoading(false));
    }, [notifOpen]);

    // Auto-refresh notifications every 30s
    useEffect(() => {
        const interval = setInterval(() => {
            fetch("/api/history?page_size=10")
                .then(r => r.json())
                .then(data => {
                    if (data.success) {
                        setNotifications(data.data.tasks as TaskNotification[]);
                    }
                })
                .catch(() => {});
        }, 30000);
        return () => clearInterval(interval);
    }, []);

    // Track recent notifications
    useEffect(() => {
        setHasRecentNotif(notifications.some(n => {
            const d = new Date(n.created_at);
            const now = new Date();
            return now.getTime() - d.getTime() < 3600000;
        }));
    }, [notifications]);

    useEffect(() => {
        (async () => {
            const supabase = await getSupabaseBrowserClient();
            if (!supabase) {
                setLoading(false);
                return;
            }

            supabase.auth.getSession().then(({
                data: { session }
            }: {
                data: {
                    session: {
                        user?: {
                            email?: string;
                            id?: string;
                            created_at?: string;
                        };
                    } | null;
                };
            }) => {
                if (session?.user) {
                    setUser({
                        email: session.user.email,
                        id: session.user.id,
                        created_at: session.user.created_at,
                    });
                }
                setLoading(false);
            });

            const { data: { subscription } } = supabase.auth.onAuthStateChange((
                _event: string,
                session: {
                    user?: {
                        email?: string;
                        id?: string;
                        created_at?: string;
                    };
                } | null
            ) => {
                if (session?.user) {
                    setUser({
                        email: session.user.email,
                        id: session.user.id,
                        created_at: session.user.created_at,
                    });
                } else {
                    setUser(null);
                    router.push("/login");
                }
            });

            return () => subscription.unsubscribe();
        })();
    }, [router]);

    if (loading) {
        return (
            <div className="min-h-screen bg-[var(--background)] flex items-center justify-center">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-8 h-8 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
                    <span className="text-sm text-[var(--muted-foreground)]">加载中...</span>
                </div>
            </div>
        );
    }

    const userInitial = user?.email ? user.email[0].toUpperCase() : "U";
    const runningCount = notifications.filter(n => n.status === "running").length;

    return (
        <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
            {/* Top Bar */}
            <header className="sticky top-0 z-50 h-14 flex items-center justify-between px-5 glass-strong">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center">
                        <Brain className="w-4 h-4 text-white" />
                    </div>
                    <span className="font-bold text-base text-glow-primary">DAZ大模型分析平台</span>
                </div>
                <div className="flex items-center gap-3">
                    {/* Notification Bell */}
                    <div className="relative" ref={notifRef}>
                        <button
                            onClick={() => setNotifOpen(!notifOpen)}
                            className="relative p-2 rounded-lg hover:bg-[var(--muted)] transition-colors"
                        >
                            <Bell className="w-4 h-4 text-[var(--muted-foreground)]" />
                            {(runningCount > 0 || hasRecentNotif) && (
                                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[var(--destructive)] animate-pulse" />
                            )}
                        </button>

                        {/* Notification Dropdown */}
                        {notifOpen && (
                            <div className="absolute right-0 top-full mt-2 w-80 glass-strong rounded-xl border border-[var(--outline-variant)] shadow-2xl overflow-hidden z-50">
                                {/* Header */}
                                <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--outline-variant)]">
                                    <span className="text-sm font-semibold">消息通知</span>
                                    <button
                                        onClick={() => setNotifOpen(false)}
                                        className="p-1 rounded hover:bg-[var(--muted)] transition-colors"
                                    >
                                        <X className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
                                    </button>
                                </div>

                                {/* Notification List */}
                                <div className="max-h-96 overflow-y-auto">
                                    {notifLoading ? (
                                        <div className="flex items-center justify-center py-8">
                                            <Loader2 className="w-5 h-5 text-[var(--primary)] animate-spin" />
                                            <span className="ml-2 text-sm text-[var(--muted-foreground)]">加载中...</span>
                                        </div>
                                    ) : notifications.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center py-8 text-[var(--muted-foreground)]">
                                            <Bell className="w-8 h-8 mb-2 opacity-30" />
                                            <span className="text-sm">暂无消息</span>
                                        </div>
                                    ) : (
                                        notifications.map(task => (
                                            <div
                                                key={task.id}
                                                onClick={() => {
                                                    setNotifOpen(false);
                                                    router.push("/detect-tasks");
                                                }}
                                                className="flex items-start gap-3 px-4 py-3 hover:bg-[var(--muted)]/50 cursor-pointer transition-colors border-b border-[var(--outline-variant)]/30 last:border-b-0"
                                            >
                                                <div className="mt-0.5 shrink-0">
                                                    {getStatusIcon(task.status)}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        {task.task_type === "video" ? (
                                                            <Video className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                                                        ) : (
                                                            <ImageIcon className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                                                        )}
                                                        <span className="text-sm font-medium truncate">
                                                            {task.dag_config?.name || (task.task_type === "video" ? "视频检测" : "图片检测")}
                                                        </span>
                                                        <span className={cn(
                                                            "text-[10px] px-1.5 py-0.5 rounded-full shrink-0",
                                                            task.status === "completed" && "bg-[#62FAD3]/10 text-[#62FAD3]",
                                                            task.status === "running" && "bg-[#69E7FF]/10 text-[#69E7FF]",
                                                            task.status === "failed" && "bg-[#FF5757]/10 text-[#FF5757]",
                                                            task.status === "pending" && "bg-[var(--muted)] text-[var(--muted-foreground)]",
                                                        )}>
                                                            {getStatusText(task.status)}
                                                        </span>
                                                    </div>
                                                    <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                                                        <span>{task.task_type === "video" ? "视频" : "图片"}</span>
                                                        {task.dag_config?.label_names && task.dag_config.label_names.length > 0 && (
                                                            <>
                                                                <span>·</span>
                                                                <span className="truncate">{task.dag_config.label_names.slice(0, 3).join("、")}{task.dag_config.label_names.length > 3 ? "..." : ""}</span>
                                                            </>
                                                        )}
                                                        {task.result_count !== undefined && task.result_count > 0 && (
                                                            <>
                                                                <span>·</span>
                                                                <span>{task.result_count}条结果</span>
                                                            </>
                                                        )}
                                                    </div>
                                                    <div className="mt-0.5 text-[10px] text-[var(--muted-foreground)]/60">
                                                        {formatTimeAgo(task.created_at)}
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>

                                {/* Footer */}
                                <div className="border-t border-[var(--outline-variant)]">
                                    <Link
                                        href="/detect-tasks"
                                        onClick={() => setNotifOpen(false)}
                                        className="flex items-center justify-center gap-1 py-2.5 text-xs text-[var(--primary)] hover:bg-[var(--muted)]/50 transition-colors"
                                    >
                                        查看全部任务
                                    </Link>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* User Avatar - links to profile */}
                    <Link
                        href="/profile"
                        className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-[var(--muted)] transition-colors"
                        title="个人中心"
                    >
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center text-xs font-bold text-white">
                            {userInitial}
                        </div>
                        <span className="text-sm text-[var(--muted-foreground)] max-w-[120px] truncate">
                            {user?.email || "用户"}
                        </span>
                    </Link>
                </div>
            </header>

            <div className="flex" style={{ height: "calc(100vh - 3.5rem)" }}>
                {/* Sidebar */}
                <aside className="w-56 shrink-0 bg-[var(--surface-container-lowest)] overflow-y-auto border-r border-[var(--outline-variant)]">
                    <div className="p-3 space-y-1">
                        {NAV_SECTIONS.map(section => (
                            <div key={section.label ?? "root"} className="mb-1">
                                {section.label && (
                                    <div className="px-3 py-1.5 text-xs font-semibold text-[var(--muted-foreground)]/60 uppercase tracking-wider">
                                        {section.label}
                                    </div>
                                )}
                                {section.items.map(item => {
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

                {/* Main Content */}
                <main className="flex-1 min-w-0 overflow-y-auto bg-[var(--background)] p-6">
                    {children}
                </main>
            </div>
        </div>
    );
}
