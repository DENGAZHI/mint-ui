"use client";

import React, { useEffect, useState } from "react";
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
  LogOut,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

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
    label: "标签系统",
    items: [
      { href: "/label-management", label: "标签管理", icon: Tags },
    ],
  },
  {
    label: "模型管理",
    items: [
      { href: "/model-management", label: "模型配置", icon: Boxes },
      { href: "/token-usage", label: "用量统计", icon: Coins },
    ],
  },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<{ email?: string; id?: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const supabase = await getSupabaseBrowserClient();
      if (!supabase) {
        setLoading(false);
        return;
      }

      supabase.auth.getSession().then(({ data: { session } }: { data: { session: { user?: { email?: string; id?: string } } | null } }) => {
        if (session?.user) {
          setUser({ email: session.user.email, id: session.user.id });
        }
        setLoading(false);
      });

      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: string, session: { user?: { email?: string; id?: string } } | null) => {
        if (session?.user) {
          setUser({ email: session.user.email, id: session.user.id });
        } else {
          setUser(null);
          router.push("/login");
        }
      });

      return () => subscription.unsubscribe();
    })();
  }, [router]);

  const handleLogout = async () => {
    const supabase = await getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    router.push("/login");
  };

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

  const userEmail = user?.email || "";
  const userInitial = userEmail ? userEmail[0].toUpperCase() : "U";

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
              {userInitial}
            </div>
            <span className="text-sm text-[var(--muted-foreground)] max-w-[160px] truncate" title={userEmail}>
              {userEmail || "用户"}
            </span>
            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg hover:bg-[var(--muted)] transition-colors ml-1"
              title="退出登录"
            >
              <LogOut className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
            </button>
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
