"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";

import {
    ScanSearch,
    Tags,
    Boxes,
    Coins,
    Upload,
    FileVideo,
    ListChecks,
    Database,
    BookOpen,
    Zap,
    ChevronRight,
    ExternalLink,
    Copy,
    Check,
    ArrowRight,
    Monitor,
    Radio,
    PlayCircle,
    Image,
    Video,
    Settings,
    Activity,
    Clock,
    TrendingUp,
    Eye,
} from "lucide-react";

interface DashboardStats {
    totalTasks: number;
    todayTasks: number;
    totalModels: number;
    totalTokens: number;
    totalCost: number;
    totalLabels: number;
    totalScenes: number;
}

interface ApiEndpoint {
    method: "GET" | "POST" | "PUT" | "DELETE";
    path: string;
    description: string;
    params?: string;
}

const API_ENDPOINTS: ApiEndpoint[] = [{
    method: "POST",
    path: "/api/detect",
    description: "多模态LLM图片识别（支持模型选择+Token追踪）",
    params: "images, labels, scene_id, model_id, output_mode"
}, {
    method: "POST",
    path: "/api/detect-video",
    description: "视频帧检测（ffmpeg抽帧+逐帧识别）",
    params: "video/stream_url, stream_type, frame_interval, max_frames, model_id, labels"
}, {
    method: "GET",
    path: "/api/models",
    description: "获取模型列表",
    params: "enabled"
}, {
    method: "POST",
    path: "/api/models",
    description: "创建模型",
    params: "name, provider, model_id, input_price_per_1k, output_price_per_1k"
}, {
    method: "PUT",
    path: "/api/models/[id]",
    description: "更新模型配置",
    params: "name, is_default, is_enabled, ..."
}, {
    method: "DELETE",
    path: "/api/models/[id]",
    description: "删除模型",
    params: "-"
}, {
    method: "GET",
    path: "/api/scenes",
    description: "获取场景列表",
    params: "with_labels"
}, {
    method: "POST",
    path: "/api/scenes",
    description: "创建场景（含标签绑定）",
    params: "name, description, label_ids"
}, {
    method: "PUT",
    path: "/api/scenes/[id]",
    description: "更新场景（含标签绑定）",
    params: "name, label_ids, ..."
}, {
    method: "DELETE",
    path: "/api/scenes/[id]",
    description: "删除场景",
    params: "-"
}, {
    method: "GET",
    path: "/api/labels",
    description: "获取标签列表",
    params: "-"
}, {
    method: "POST",
    path: "/api/labels",
    description: "创建标签",
    params: "name, color, category, description"
}, {
    method: "GET",
    path: "/api/token-usage",
    description: "获取Token消耗统计",
    params: "days, model_id, page, page_size"
}, {
    method: "POST",
    path: "/api/token-usage",
    description: "记录Token消耗",
    params: "model_id, input_tokens, output_tokens, ..."
}, {
    method: "GET",
    path: "/api/history",
    description: "获取任务历史列表",
    params: "task_type, status, page_size"
}, {
    method: "GET",
    path: "/api/history/[taskId]",
    description: "获取任务详情（含检测结果）",
    params: "-"
}, {
    method: "DELETE",
    path: "/api/history/[taskId]",
    description: "删除任务",
    params: "-"
}, {
    method: "GET",
    path: "/api/algorithms",
    description: "获取算法列表",
    params: "-"
}, {
    method: "POST",
    path: "/api/video/start",
    description: "启动视频流任务",
    params: "stream_url, stream_type"
}, {
    method: "POST",
    path: "/api/video/stop/[taskId]",
    description: "停止视频流任务",
    params: "-"
}];

const METHOD_COLORS: Record<string, string> = {
    GET: "bg-emerald-500/20 text-emerald-400",
    POST: "bg-blue-500/20 text-blue-400",
    PUT: "bg-amber-500/20 text-amber-400",
    DELETE: "bg-red-500/20 text-red-400"
};

const FEATURE_MODULES = [{
    title: "智能预检",
    icon: ScanSearch,
    color: "text-[#7C5CFF]",
    glow: "shadow-[0_0_20px_rgba(124,92,255,0.15)]",
    borderColor: "border-[#7C5CFF]/20",
    description: "基于多模态大模型的AI视觉分析，支持图片/视频检测、实时流分析",

    links: [{
        label: "上传检测",
        href: "/upload-detect",
        icon: Upload
    }, {
        label: "检测任务",
        href: "/detect-tasks",
        icon: ListChecks
    }, {
        label: "数据中心",
        href: "/data-center",
        icon: Database
    }]
}, {
    title: "标签系统",
    icon: Tags,
    color: "text-[#69E7FF]",
    glow: "shadow-[0_0_20px_rgba(105,231,255,0.15)]",
    borderColor: "border-[#69E7FF]/20",
    description: "自定义识别提示词，通过标签组合场景，驱动AI精准识别目标",

    links: [{
        label: "标签管理",
        href: "/label-management",
        icon: Tags
    }]
}, {
    title: "模型管理",
    icon: Boxes,
    color: "text-[#62FAD3]",
    glow: "shadow-[0_0_20px_rgba(98,250,211,0.15)]",
    borderColor: "border-[#62FAD3]/20",
    description: "配置多模态大模型，支持豆包/Kimi/智谱/DeepSeek等，自动追踪Token消耗和成本",

    links: [{
        label: "模型配置",
        href: "/model-management",
        icon: Settings
    }, {
        label: "用量统计",
        href: "/token-usage",
        icon: Coins
    }]
}];

const WORKFLOW_STEPS = [{
    step: 1,
    title: "配置模型",
    desc: "在「模型配置」中选择或添加多模态大模型，设为默认模型",
    link: "/model-management",
    icon: Boxes
}, {
    step: 2,
    title: "创建标签",
    desc: "在「标签管理」中创建识别目标，如\"人员\"、\"车辆\"、\"安全帽\"等",
    link: "/label-management",
    icon: Tags
}, {
    step: 3,
    title: "组合场景",
    desc: "将标签绑定到场景，如\"工地安全\"场景绑定\"安全帽\"+\"反光衣\"标签",
    link: "/label-management",
    icon: ScanSearch
}, {
    step: 4,
    title: "上传检测",
    desc: "上传图片或视频，选择场景和模型，AI自动识别并标注结果",
    link: "/upload-detect",
    icon: Upload
}, {
    step: 5,
    title: "查看结果",
    desc: "在「检测任务」中查看历史记录、原图/检测图对比、标注详情",
    link: "/detect-tasks",
    icon: Eye
}];

const INPUT_TYPES = [{
    icon: Image,
    label: "图片上传",
    desc: "JPG/PNG/WebP/BMP，支持批量",
    color: "text-[#7C5CFF]"
}, {
    icon: Video,
    label: "视频上传",
    desc: "MP4/AVI/MOV/MKV",
    color: "text-[#69E7FF]"
}, {
    icon: Radio,
    label: "国标GB28181",
    desc: "安防摄像头标准协议",
    color: "text-[#62FAD3]"
}, {
    icon: Monitor,
    label: "RTSP/HLS流",
    desc: "实时视频流地址",
    color: "text-[#FFB020]"
}];

export default function DashboardPage() {
    const [mounted, setMounted] = useState(false);

    const [stats, setStats] = useState<DashboardStats>({
        totalTasks: 0,
        todayTasks: 0,
        totalModels: 0,
        totalTokens: 0,
        totalCost: 0,
        totalLabels: 0,
        totalScenes: 0
    });

    const [copiedPath, setCopiedPath] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<"guide" | "api">("guide");
    useEffect(() => setMounted(true), []);

    useEffect(() => {
        if (!mounted)
            return;

        const fetchStats = async () => {
            try {
                const [historyRes, modelsRes, tokenRes, labelsRes, scenesRes] = await Promise.all([
                    fetch("/api/history?page_size=1").then(r => r.json()),
                    fetch("/api/models").then(r => r.json()),
                    fetch("/api/token-usage?days=30").then(r => r.json()),
                    fetch("/api/labels").then(r => r.json()),
                    fetch("/api/scenes?with_labels=true").then(r => r.json())
                ]);

                setStats({
                    totalTasks: historyRes?.data?.total ?? historyRes?.data?.length ?? 0,
                    todayTasks: 0,
                    totalModels: modelsRes?.data?.length ?? 0,
                    totalTokens: tokenRes?.data?.stats?.total_tokens ?? 0,
                    totalCost: tokenRes?.data?.stats?.total_cost ?? 0,
                    totalLabels: labelsRes?.data?.length ?? 0,
                    totalScenes: scenesRes?.data?.length ?? 0
                });
            } catch {}
        };

        fetchStats();
    }, [mounted]);

    const copyPath = (path: string) => {
        navigator.clipboard.writeText(path);
        setCopiedPath(path);
        setTimeout(() => setCopiedPath(null), 1500);
    };

    const formatNumber = (n: number) => {
        if (n >= 10000)
            return (n / 10000).toFixed(1) + "万";

        if (n >= 1000)
            return (n / 1000).toFixed(1) + "K";

        return n.toLocaleString();
    };

    if (!mounted)
        return null;

    return (
        <div className="space-y-6 max-w-[1400px] mx-auto">
            {}
            <div className="glass rounded-2xl p-8 relative overflow-hidden">
                <div
                    className="absolute inset-0 bg-gradient-to-br from-[#7C5CFF]/10 via-transparent to-[#69E7FF]/5 pointer-events-none" />
                <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-3">
                        <div
                            className="w-10 h-10 rounded-xl bg-[#7C5CFF]/20 flex items-center justify-center">
                            <Zap className="w-5 h-5 text-[#7C5CFF]" />
                        </div>
                        <h1
                            className="text-2xl font-bold bg-gradient-to-r from-[#7C5CFF] to-[#69E7FF] bg-clip-text text-transparent">大模型分析平台</h1>
                    </div>
                    <p
                        className="text-[var(--muted-foreground)] text-sm leading-relaxed max-w-2xl">集成AI视觉分析，提供从数据采集、标签定义、场景编排到模型识别和部署的全流程解决方案。
                                    支持多模态LLM智能识别、国标GB/T 28181、RTSP等多种视频协议。
                                  </p>
                </div>
            </div>
            {}
            <div className="grid grid-cols-4 gap-4">
                {[{
                    label: "检测任务",
                    value: formatNumber(stats.totalTasks),
                    icon: ScanSearch,
                    color: "#7C5CFF"
                }, {
                    label: "可用模型",
                    value: String(stats.totalModels),
                    icon: Boxes,
                    color: "#69E7FF"
                }, {
                    label: "Token消耗",
                    value: formatNumber(stats.totalTokens),
                    icon: Activity,
                    color: "#62FAD3"
                }, {
                    label: "累计成本",
                    value: `¥${stats.totalCost.toFixed(2)}`,
                    icon: Coins,
                    color: "#FFB020"
                }].map(stat => <div key={stat.label} className="glass rounded-xl p-5 card-hover">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs text-[var(--muted-foreground)] mb-1">{stat.label}</p>
                            <p className="text-2xl font-bold">{stat.value}</p>
                        </div>
                        <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center"
                            style={{
                                backgroundColor: `${stat.color}15`
                            }}>
                            <stat.icon
                                className="w-5 h-5"
                                style={{
                                    color: stat.color
                                }} />
                        </div>
                    </div>
                </div>)}
            </div>
            {}
            <div className="grid grid-cols-3 gap-4">
                {FEATURE_MODULES.map(mod => <div
                    key={mod.title}
                    className={`glass rounded-xl p-6 card-hover border ${mod.borderColor} ${mod.glow}`}>
                    <div className="flex items-center gap-3 mb-4">
                        <div
                            className="w-9 h-9 rounded-lg bg-[var(--muted)] flex items-center justify-center">
                            <mod.icon className={`w-5 h-5 ${mod.color}`} />
                        </div>
                        <h3 className="font-semibold">{mod.title}</h3>
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)] leading-relaxed mb-4">{mod.description}</p>
                    <div className="space-y-2">
                        {mod.links.map(link => <Link
                            key={link.href + link.label}
                            href={link.href}
                            className="flex items-center gap-2 text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors group">
                            <link.icon className="w-3.5 h-3.5" />
                            <span>{link.label}</span>
                            <ChevronRight
                                className="w-3 h-3 ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                        </Link>)}
                    </div>
                </div>)}
            </div>
            {}
            <div className="glass rounded-xl p-6">
                <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
                    <FileVideo className="w-4 h-4 text-[#69E7FF]" />支持的输入类型
                            </h3>
                <div className="grid grid-cols-4 gap-4">
                    {INPUT_TYPES.map(t => <div
                        key={t.label}
                        className="flex items-center gap-3 p-3 rounded-lg bg-[var(--muted)]">
                        <t.icon className={`w-5 h-5 ${t.color} flex-shrink-0`} />
                        <div>
                            <p className="text-sm font-medium">{t.label}</p>
                            <p className="text-xs text-[var(--muted-foreground)]">{t.desc}</p>
                        </div>
                    </div>)}
                </div>
            </div>
            {}
            <div className="glass rounded-xl overflow-hidden">
                {}
                <div className="flex border-b border-[var(--outline-variant)]">
                    <button
                        onClick={() => setActiveTab("guide")}
                        className={`flex items-center gap-2 px-6 py-3 text-sm font-medium transition-colors ${activeTab === "guide" ? "text-[#7C5CFF] border-b-2 border-[#7C5CFF]" : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`}>
                        <BookOpen className="w-4 h-4" />使用指南
                                  </button>
                    <button
                        onClick={() => setActiveTab("api")}
                        className={`flex items-center gap-2 px-6 py-3 text-sm font-medium transition-colors ${activeTab === "api" ? "text-[#7C5CFF] border-b-2 border-[#7C5CFF]" : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`}>
                        <ExternalLink className="w-4 h-4" />API 接口文档
                                  </button>
                </div>
                <div className="p-6">
                    {activeTab === "guide" ? <div className="space-y-6">
                        {}
                        <div>
                            <h4 className="text-sm font-semibold mb-4 flex items-center gap-2">
                                <TrendingUp className="w-4 h-4 text-[#62FAD3]" />快速开始
                                                </h4>
                            <div className="grid grid-cols-5 gap-3">
                                {WORKFLOW_STEPS.map(s => <Link
                                    key={s.step}
                                    href={s.link}
                                    className="relative p-4 rounded-xl bg-[var(--muted)] hover:bg-[var(--surface-container-high)] transition-colors group">
                                    <div className="text-xs font-bold text-[#7C5CFF] mb-2">STEP {s.step}</div>
                                    <s.icon className="w-5 h-5 text-[var(--muted-foreground)] mb-2" />
                                    <p className="text-sm font-medium mb-1">{s.title}</p>
                                    <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">{s.desc}</p>
                                    <ArrowRight
                                        className="w-3.5 h-3.5 absolute top-1/2 -right-1.5 -translate-y-1/2 text-[var(--muted-foreground)] opacity-0 group-hover:opacity-100 transition-opacity" />
                                </Link>)}
                            </div>
                        </div>
                        {}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="p-4 rounded-xl bg-[var(--muted)]">
                                <h5 className="text-sm font-semibold mb-3 flex items-center gap-2">
                                    <ScanSearch className="w-4 h-4 text-[#7C5CFF]" />智能预检
                                                      </h5>
                                <ul
                                    className="space-y-2 text-xs text-[var(--muted-foreground)] leading-relaxed">
                                    <li className="flex gap-2"><span className="text-[#7C5CFF]">●</span>上传图片后，AI自动识别目标并标注bbox框+中文标签+置信度</li>
                                    <li className="flex gap-2"><span className="text-[#7C5CFF]">●</span>上传视频后，自动抽帧逐帧检测，支持MP4/AVI/MOV等格式</li>
                                    <li className="flex gap-2"><span className="text-[#7C5CFF]">●</span>输入国标/RTSP/HLS流地址，实时分析视频画面</li>
                                    <li className="flex gap-2"><span className="text-[#7C5CFF]">●</span>三种输出模式：检测（bbox标注）、分割（区域描述）、检测+分割</li>
                                    <li className="flex gap-2"><span className="text-[#7C5CFF]">●</span>检测结果含环境描述、场景类型、告警级别等结构化信息</li>
                                </ul>
                            </div>
                            <div className="p-4 rounded-xl bg-[var(--muted)]">
                                <h5 className="text-sm font-semibold mb-3 flex items-center gap-2">
                                    <Tags className="w-4 h-4 text-[#69E7FF]" />标签与场景
                                                      </h5>
                                <ul
                                    className="space-y-2 text-xs text-[var(--muted-foreground)] leading-relaxed">
                                    <li className="flex gap-2"><span className="text-[#69E7FF]">●</span>标签即识别提示词：创建"人员"标签，AI会识别图片中的所有人</li>
                                    <li className="flex gap-2"><span className="text-[#69E7FF]">●</span>场景组合标签：如"工地安全"场景绑定"安全帽"+"反光衣"+"人员"</li>
                                    <li className="flex gap-2"><span className="text-[#69E7FF]">●</span>选择场景检测时，系统自动使用场景内所有标签作为识别目标</li>
                                    <li className="flex gap-2"><span className="text-[#69E7FF]">●</span>支持自定义标签颜色和分类，便于管理和区分</li>
                                </ul>
                            </div>
                            <div className="p-4 rounded-xl bg-[var(--muted)]">
                                <h5 className="text-sm font-semibold mb-3 flex items-center gap-2">
                                    <Boxes className="w-4 h-4 text-[#62FAD3]" />模型管理
                                                      </h5>
                                <ul
                                    className="space-y-2 text-xs text-[var(--muted-foreground)] leading-relaxed">
                                    <li className="flex gap-2"><span className="text-[#62FAD3]">●</span>支持多模型配置：Doubao Seed 2.0 Pro/Lite/Mini、Kimi K2.5、GLM-5等</li>
                                    <li className="flex gap-2"><span className="text-[#62FAD3]">●</span>每个模型可设置输入/输出单价（元/千tokens），自动计算成本</li>
                                    <li className="flex gap-2"><span className="text-[#62FAD3]">●</span>设为默认模型后，检测时自动使用；也可每次手动切换</li>
                                    <li className="flex gap-2"><span className="text-[#62FAD3]">●</span>启用/禁用模型控制可选范围</li>
                                </ul>
                            </div>
                            <div className="p-4 rounded-xl bg-[var(--muted)]">
                                <h5 className="text-sm font-semibold mb-3 flex items-center gap-2">
                                    <Coins className="w-4 h-4 text-[#FFB020]" />Token与成本
                                                      </h5>
                                <ul
                                    className="space-y-2 text-xs text-[var(--muted-foreground)] leading-relaxed">
                                    <li className="flex gap-2"><span className="text-[#FFB020]">●</span>每次检测自动记录使用的模型、Token数量和计算成本</li>
                                    <li className="flex gap-2"><span className="text-[#FFB020]">●</span>成本 = 输入tokens × 输入单价 + 输出tokens × 输出单价</li>
                                    <li className="flex gap-2"><span className="text-[#FFB020]">●</span>支持按模型/日期范围筛选查看消耗趋势</li>
                                    <li className="flex gap-2"><span className="text-[#FFB020]">●</span>检测完成即时展示本次消耗，历史数据在「用量统计」查看</li>
                                </ul>
                            </div>
                        </div>
                    </div> : <div className="space-y-2">
                        <p className="text-xs text-[var(--muted-foreground)] mb-4">所有接口基于 RESTful 风格，返回 JSON 格式数据。Base URL 为当前域名，如 <code className="px-1.5 py-0.5 rounded bg-[var(--muted)] text-[#7C5CFF]">https://your-domain.com</code>
                        </p>
                        {}
                        <div
                            className="grid grid-cols-[80px_1fr_1fr_200px_40px] gap-2 text-xs text-[var(--muted-foreground)] px-3 py-2 border-b border-[var(--outline-variant)]">
                            <span>方法</span>
                            <span>路径</span>
                            <span>说明</span>
                            <span>参数</span>
                            <span></span>
                        </div>
                        {}
                        {API_ENDPOINTS.map(ep => <div
                            key={`${ep.method}-${ep.path}`}
                            className="grid grid-cols-[80px_1fr_1fr_200px_40px] gap-2 items-center px-3 py-2.5 rounded-lg hover:bg-[var(--muted)] transition-colors group text-sm">
                            <span
                                className={`text-xs font-mono px-2 py-0.5 rounded text-center ${METHOD_COLORS[ep.method]}`}>
                                {ep.method}
                            </span>
                            <code className="font-mono text-xs text-[var(--foreground)]">{ep.path}</code>
                            <span className="text-xs text-[var(--muted-foreground)]">{ep.description}</span>
                            <span className="text-xs text-[var(--muted-foreground)] font-mono truncate">{ep.params || "-"}</span>
                            <button
                                onClick={() => copyPath(ep.path)}
                                className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-[var(--surface-container-high)]"
                                title="复制路径">
                                {copiedPath === ep.path ? <Check className="w-3.5 h-3.5 text-[#62FAD3]" /> : <Copy className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />}
                            </button>
                        </div>)}
                        {}
                        <div className="mt-6 p-4 rounded-xl bg-[var(--muted)]">
                            <h5 className="text-xs font-semibold mb-3 text-[var(--foreground)]">统一响应格式</h5>
                            <pre
                                className="text-xs text-[var(--muted-foreground)] leading-relaxed overflow-x-auto">
                                {`{
  "success": true,
  "data": { ... }       // 成功时返回数据
}

// 错误时
{
  "success": false,
  "error": "错误描述"
}`}
                            </pre>
                        </div>
                        {}
                        <div className="p-4 rounded-xl bg-[var(--muted)]">
                            <h5 className="text-xs font-semibold mb-3 text-[var(--foreground)]">图片检测接口示例</h5>
                            <pre
                                className="text-xs text-[var(--muted-foreground)] leading-relaxed overflow-x-auto">
                                {`// 请求 (multipart/form-data)
POST /api/detect
Content-Type: multipart/form-data

images: [File]           // 图片文件（支持多张）
labels: "人员,车辆,安全帽"  // 识别标签（逗号分隔）
model_id: "xxx"          // 可选：模型ID，不传则用默认模型
output_mode: "detect"    // detect | segment | detect_segment
scene_id: "xxx"          // 可选：场景ID，自动加载场景标签

// 响应
{
  "success": true,
  "data": {
    "results": [{
      "scene_type": "工业安全",
      "objects": [{
        "name": "人员", "confidence": 0.95,
        "bbox": { "x": 10.2, "y": 15.5, "w": 25.3, "h": 40.1 }
      }],
      "environment_description": "室内工厂车间...",
      "alerts": [{ "level": "warning", "message": "未佩戴安全帽" }]
    }],
    "model": { "name": "Doubao Seed 2.0 Pro", "model_id": "..." },
    "token_usage": {
      "input_tokens": 1250, "output_tokens": 380,
      "total_cost": 0.0109
    }
  }
}`}
                            </pre>
                        </div>
                        {}
                        <div className="p-4 rounded-xl bg-[var(--muted)]">
                            <h5 className="text-xs font-semibold mb-3 text-[var(--foreground)]">视频检测接口示例</h5>
                            <pre
                                className="text-xs text-[var(--muted-foreground)] leading-relaxed overflow-x-auto">
                                {`// 请求 (multipart/form-data)
POST /api/detect-video

video: [File]             // 视频文件（与stream_url二选一）
stream_url: "rtsp://..."  // 视频流地址（与video二选一）
stream_type: "rtsp"       // gb28181 | rtsp | hls
frame_interval: 5         // 抽帧间隔（秒），默认5
max_frames: 10            // 最大帧数，默认10
labels: "人员,烟火"        // 识别标签
model_id: "xxx"           // 可选：模型ID
output_mode: "detect"     // detect | segment | detect_segment

// 响应
{
  "success": true,
  "data": {
    "task_id": "xxx",
    "total_frames": 10,
    "detected_frames": 8,
    "results": [{
      "frame_index": 0,
      "timestamp": "00:00:05",
      "image_url": "/tmp/frames/xxx_frame_0.jpg",
      "detection": { "scene_type": "...", "objects": [...] }
    }],
    "token_usage": { ... }
  }
}`}
                            </pre>
                        </div>
                    </div>}
                </div>
            </div>
            {}
            <div className="grid grid-cols-2 gap-4">
                <div className="glass rounded-xl p-5">
                    <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#7C5CFF]" />系统概况
                                  </h3>
                    <div className="grid grid-cols-2 gap-3">
                        {[{
                            label: "标签总数",
                            value: stats.totalLabels,
                            color: "#69E7FF"
                        }, {
                            label: "场景总数",
                            value: stats.totalScenes,
                            color: "#62FAD3"
                        }, {
                            label: "可用模型",
                            value: stats.totalModels,
                            color: "#7C5CFF"
                        }, {
                            label: "30日Token",
                            value: formatNumber(stats.totalTokens),
                            color: "#FFB020"
                        }].map(
                            item => <div key={item.label} className="p-3 rounded-lg bg-[var(--muted)]">
                                <p className="text-xs text-[var(--muted-foreground)] mb-1">{item.label}</p>
                                <p
                                    className="text-lg font-bold"
                                    style={{
                                        color: item.color
                                    }}>{item.value}</p>
                            </div>
                        )}
                    </div>
                </div>
                <div className="glass rounded-xl p-5">
                    <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                        <PlayCircle className="w-4 h-4 text-[#62FAD3]" />快速入口
                                  </h3>
                    <div className="grid grid-cols-2 gap-3">
                        {[{
                            label: "上传图片检测",
                            href: "/upload-detect",
                            icon: Upload,
                            color: "#7C5CFF"
                        }, {
                            label: "视频/流检测",
                            href: "/upload-detect",
                            icon: FileVideo,
                            color: "#69E7FF"
                        }, {
                            label: "查看任务历史",
                            href: "/detect-tasks",
                            icon: ListChecks,
                            color: "#62FAD3"
                        }, {
                            label: "管理标签场景",
                            href: "/label-management",
                            icon: Tags,
                            color: "#FFB020"
                        }].map(item => <Link
                            key={item.label}
                            href={item.href}
                            className="flex items-center gap-2 p-3 rounded-lg bg-[var(--muted)] hover:bg-[var(--surface-container-high)] transition-colors group">
                            <item.icon
                                className="w-4 h-4 flex-shrink-0"
                                style={{
                                    color: item.color
                                }} />
                            <span className="text-xs font-medium">{item.label}</span>
                            <ChevronRight
                                className="w-3 h-3 ml-auto opacity-0 group-hover:opacity-100 transition-opacity text-[var(--muted-foreground)]" />
                        </Link>)}
                    </div>
                </div>
            </div>
        </div>
    );
}