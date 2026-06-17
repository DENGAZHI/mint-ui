"use client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    User,
    Mail,
    Calendar,
    LogOut,
    Shield,
    Activity,
    Coins,
    ChevronRight,
    AlertTriangle,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

interface UserProfile {
    email: string;
    id: string;
    created_at: string;
}

interface UsageStats {
    total_requests: number;
    total_tokens: number;
    total_cost: number;
    total_images: number;
}

export default function ProfilePage() {
    const router = useRouter();
    const [user, setUser] = useState<UserProfile | null>(null);
    const [usageStats, setUsageStats] = useState<UsageStats | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            const supabase = await getSupabaseBrowserClient();
            if (!supabase) {
                setLoading(false);
                return;
            }

            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                setUser({
                    email: session.user.email || "",
                    id: session.user.id,
                    created_at: session.user.created_at || "",
                });
            }
            setLoading(false);
        })();
    }, []);

    useEffect(() => {
        fetch("/api/token-usage?page_size=1")
            .then(r => r.json())
            .then(data => {
                if (data.success) {
                    setUsageStats(data.data.stats);
                }
            })
            .catch(() => {});
    }, []);

    const handleLogout = async () => {
        const supabase = await getSupabaseBrowserClient();
        if (supabase) {
            await supabase.auth.signOut();
        }
        router.push("/login");
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="w-8 h-8 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!user) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-[var(--muted-foreground)]">
                <AlertTriangle className="w-10 h-10 mb-3 text-[#FFB020]" />
                <p>未找到用户信息</p>
            </div>
        );
    }

    const userInitial = user.email ? user.email[0].toUpperCase() : "U";
    const memberSince = new Date(user.created_at).toLocaleDateString("zh-CN", {
        year: "numeric",
        month: "long",
        day: "numeric",
    });

    return (
        <div className="max-w-2xl mx-auto space-y-6">
            {/* Page Title */}
            <div>
                <h1 className="text-2xl font-bold text-glow-primary">个人中心</h1>
                <p className="text-sm text-[var(--muted-foreground)] mt-1">账户信息与系统使用统计</p>
            </div>

            {/* User Card */}
            <div className="glass-card p-6 rounded-xl">
                <div className="flex items-center gap-5">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center text-2xl font-bold text-white shadow-lg shadow-[var(--primary)]/20">
                        {userInitial}
                    </div>
                    <div className="flex-1">
                        <h2 className="text-lg font-semibold">{user.email}</h2>
                        <div className="flex items-center gap-4 mt-1.5 text-sm text-[var(--muted-foreground)]">
                            <div className="flex items-center gap-1.5">
                                <Shield className="w-3.5 h-3.5" />
                                <span>管理员</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5" />
                                <span>{memberSince} 加入</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Account Details */}
            <div className="glass-card rounded-xl overflow-hidden">
                <div className="px-5 py-3 border-b border-[var(--outline-variant)]">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                        <User className="w-4 h-4 text-[var(--primary)]" />
                        账户信息
                    </h3>
                </div>
                <div className="divide-y divide-[var(--outline-variant)]/30">
                    <div className="flex items-center justify-between px-5 py-3.5">
                        <div className="flex items-center gap-3">
                            <Mail className="w-4 h-4 text-[var(--muted-foreground)]" />
                            <span className="text-sm text-[var(--muted-foreground)]">邮箱</span>
                        </div>
                        <span className="text-sm font-medium">{user.email}</span>
                    </div>
                    <div className="flex items-center justify-between px-5 py-3.5">
                        <div className="flex items-center gap-3">
                            <Shield className="w-4 h-4 text-[var(--muted-foreground)]" />
                            <span className="text-sm text-[var(--muted-foreground)]">角色</span>
                        </div>
                        <span className="text-sm font-medium px-2.5 py-0.5 rounded-full bg-[var(--primary)]/10 text-[var(--primary)]">管理员</span>
                    </div>
                    <div className="flex items-center justify-between px-5 py-3.5">
                        <div className="flex items-center gap-3">
                            <Calendar className="w-4 h-4 text-[var(--muted-foreground)]" />
                            <span className="text-sm text-[var(--muted-foreground)]">注册时间</span>
                        </div>
                        <span className="text-sm font-medium">{memberSince}</span>
                    </div>
                    <div className="flex items-center justify-between px-5 py-3.5">
                        <div className="flex items-center gap-3">
                            <Activity className="w-4 h-4 text-[var(--muted-foreground)]" />
                            <span className="text-sm text-[var(--muted-foreground)]">用户ID</span>
                        </div>
                        <span className="text-xs font-mono text-[var(--muted-foreground)] bg-[var(--muted)] px-2 py-1 rounded">{user.id.slice(0, 8)}...</span>
                    </div>
                </div>
            </div>

            {/* Usage Stats */}
            <div className="glass-card rounded-xl overflow-hidden">
                <div className="px-5 py-3 border-b border-[var(--outline-variant)]">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                        <Coins className="w-4 h-4 text-[#FFB020]" />
                        使用统计
                    </h3>
                </div>
                {usageStats ? (
                    <div className="grid grid-cols-2 gap-px bg-[var(--outline-variant)]/20">
                        <div className="bg-[var(--background)] px-5 py-4 text-center">
                            <div className="text-2xl font-bold text-[var(--primary)]">{usageStats.total_requests}</div>
                            <div className="text-xs text-[var(--muted-foreground)] mt-1">总请求数</div>
                        </div>
                        <div className="bg-[var(--background)] px-5 py-4 text-center">
                            <div className="text-2xl font-bold text-[var(--accent)]">{(usageStats.total_tokens / 1000).toFixed(1)}K</div>
                            <div className="text-xs text-[var(--muted-foreground)] mt-1">总Token数</div>
                        </div>
                        <div className="bg-[var(--background)] px-5 py-4 text-center">
                            <div className="text-2xl font-bold text-[#FFB020]">¥{usageStats.total_cost.toFixed(2)}</div>
                            <div className="text-xs text-[var(--muted-foreground)] mt-1">总费用</div>
                        </div>
                        <div className="bg-[var(--background)] px-5 py-4 text-center">
                            <div className="text-2xl font-bold text-[#62FAD3]">{usageStats.total_images}</div>
                            <div className="text-xs text-[var(--muted-foreground)] mt-1">处理图片数</div>
                        </div>
                    </div>
                ) : (
                    <div className="px-5 py-6 text-center text-sm text-[var(--muted-foreground)]">
                        加载中...
                    </div>
                )}
                <Link
                    href="/token-usage"
                    className="flex items-center justify-between px-5 py-3 border-t border-[var(--outline-variant)]/30 hover:bg-[var(--muted)]/30 transition-colors"
                >
                    <span className="text-sm text-[var(--primary)]">查看详细用量统计</span>
                    <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)]" />
                </Link>
            </div>

            {/* Quick Links */}
            <div className="glass-card rounded-xl overflow-hidden">
                <div className="divide-y divide-[var(--outline-variant)]/30">
                    <Link
                        href="/detect-tasks"
                        className="flex items-center justify-between px-5 py-3.5 hover:bg-[var(--muted)]/30 transition-colors"
                    >
                        <div className="flex items-center gap-3">
                            <Activity className="w-4 h-4 text-[var(--muted-foreground)]" />
                            <span className="text-sm">检测任务</span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)]" />
                    </Link>
                    <Link
                        href="/model-management"
                        className="flex items-center justify-between px-5 py-3.5 hover:bg-[var(--muted)]/30 transition-colors"
                    >
                        <div className="flex items-center gap-3">
                            <Coins className="w-4 h-4 text-[var(--muted-foreground)]" />
                            <span className="text-sm">模型配置</span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)]" />
                    </Link>
                </div>
            </div>

            {/* Logout Button */}
            <button
                onClick={handleLogout}
                className="w-full glass-card rounded-xl px-5 py-3.5 flex items-center gap-3 hover:bg-[#FF5757]/10 transition-colors group"
            >
                <LogOut className="w-4 h-4 text-[#FF5757]" />
                <span className="text-sm text-[#FF5757] font-medium">退出登录</span>
            </button>
        </div>
    );
}
