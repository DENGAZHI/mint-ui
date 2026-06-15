"use client";

import React, { useEffect, useState } from "react";
import { Search, Play, Square, RotateCcw, ChevronDown, ChevronRight, Cpu, Zap, Workflow } from "lucide-react";

interface WFInstance {
  id: string;
  name: string;
  status: "running" | "completed" | "failed" | "stopped";
  started: string;
  duration: string;
  trigger: string;
}

const INSTANCES: WFInstance[] = [
  { id: "WF-2025011", name: "视频自动循环检测", status: "running", started: "2025-01-15 10:23", duration: "2h 15m", trigger: "定时触发" },
  { id: "WF-2025010", name: "批量图像处理", status: "running", started: "2025-01-15 09:45", duration: "2h 53m", trigger: "手动触发" },
  { id: "WF-2025009", name: "数据标注自动化", status: "running", started: "2025-01-15 08:10", duration: "4h 28m", trigger: "API触发" },
  { id: "WF-2025008", name: "视频自动循环检测", status: "completed", started: "2025-01-14 22:00", duration: "6h 00m", trigger: "定时触发" },
  { id: "WF-2025007", name: "模型训练流水线", status: "failed", started: "2025-01-14 18:30", duration: "0h 45m", trigger: "手动触发" },
  { id: "WF-2025006", name: "批量图像处理", status: "completed", started: "2025-01-14 14:20", duration: "1h 30m", trigger: "API触发" },
  { id: "WF-2025005", name: "数据标注自动化", status: "stopped", started: "2025-01-13 16:00", duration: "0h 20m", trigger: "手动触发" },
  { id: "WF-2025004", name: "模型训练流水线", status: "completed", started: "2025-01-13 10:00", duration: "3h 45m", trigger: "手动触发" },
];

const NODE_EXECUTION = [
  { name: "视频流输入", status: "completed", time: "0.2s" },
  { name: "车辆检测", status: "completed", time: "1.8s" },
  { name: "车牌识别", status: "running", time: "—" },
  { name: "类型分类", status: "completed", time: "0.9s" },
  { name: "结果输出", status: "pending", time: "—" },
];

const LOGS = [
  { time: "10:23:05", level: "INFO", msg: "工作流启动：视频自动循环检测" },
  { time: "10:23:05", level: "INFO", msg: "节点 [视频流输入] 执行完成 (0.2s)" },
  { time: "10:23:07", level: "INFO", msg: "节点 [车辆检测] 检测到 3 个目标" },
  { time: "10:23:08", level: "WARN", msg: "节点 [车辆检测] 1个目标置信度低于阈值" },
  { time: "10:24:15", level: "ERROR", msg: "节点 [车牌识别] 第2帧处理超时，正在重试" },
];

export default function WorkflowInstancesPage() {
  const [mounted, setMounted] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const statusMap: Record<string, { color: string; label: string; pulse: boolean }> = {
    running: { color: "#69E7FF", label: "执行中", pulse: true },
    completed: { color: "#06D6A0", label: "已完成", pulse: false },
    failed: { color: "#FF6B6B", label: "已失败", pulse: false },
    stopped: { color: "#6B7280", label: "已停止", pulse: false },
  };

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "运行中", value: 3, color: "#69E7FF" },
          { label: "已完成", value: 45, color: "#06D6A0" },
          { label: "已失败", value: 5, color: "#FF6B6B" },
          { label: "总实例", value: 53, color: "#7C5CFF" },
        ].map((s) => (
          <div key={s.label} className="glass rounded-xl p-4">
            <p className="text-xs text-[var(--muted-foreground)]">{s.label}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: s.color, textShadow: `0 0 10px ${s.color}40` }}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="glass rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--outline-variant)]/30">
              <th className="text-left p-3 text-xs text-[var(--muted-foreground)] font-medium">实例ID</th>
              <th className="text-left p-3 text-xs text-[var(--muted-foreground)] font-medium">工作流名称</th>
              <th className="text-left p-3 text-xs text-[var(--muted-foreground)] font-medium">状态</th>
              <th className="text-left p-3 text-xs text-[var(--muted-foreground)] font-medium">开始时间</th>
              <th className="text-left p-3 text-xs text-[var(--muted-foreground)] font-medium">耗时</th>
              <th className="text-left p-3 text-xs text-[var(--muted-foreground)] font-medium">触发方式</th>
              <th className="text-left p-3 text-xs text-[var(--muted-foreground)] font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {INSTANCES.map((inst) => {
              const st = statusMap[inst.status];
              const isExpanded = expandedId === inst.id;
              return (
                <React.Fragment key={inst.id}>
                  <tr
                    className="border-b border-[var(--outline-variant)]/10 hover:bg-[var(--muted)]/20 cursor-pointer transition-colors"
                    onClick={() => setExpandedId(isExpanded ? null : inst.id)}
                  >
                    <td className="p-3 text-[var(--primary)] font-mono text-xs">#{inst.id}</td>
                    <td className="p-3 font-medium">{inst.name}</td>
                    <td className="p-3">
                      <span className="flex items-center gap-1.5 text-xs">
                        {st.pulse && <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: st.color, boxShadow: `0 0 6px ${st.color}` }} />}
                        <span style={{ color: st.color }}>{st.label}</span>
                      </span>
                    </td>
                    <td className="p-3 text-[var(--muted-foreground)]">{inst.started}</td>
                    <td className="p-3 text-[var(--muted-foreground)]">{inst.duration}</td>
                    <td className="p-3"><span className="px-2 py-0.5 rounded-full text-xs bg-[var(--muted)]">{inst.trigger}</span></td>
                    <td className="p-3">
                      <div className="flex items-center gap-1">
                        {inst.status === "running" && (
                          <button className="p-1 rounded hover:bg-[var(--muted)] text-[var(--error)]"><Square className="w-3.5 h-3.5" /></button>
                        )}
                        {inst.status === "failed" && (
                          <button className="p-1 rounded hover:bg-[var(--muted)] text-[var(--accent)]"><RotateCcw className="w-3.5 h-3.5" /></button>
                        )}
                        <button className="p-1 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)]">
                          {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr>
                      <td colSpan={7} className="p-4 bg-[var(--muted)]/10">
                        <div className="grid grid-cols-3 gap-4">
                          {/* Node execution */}
                          <div className="space-y-2">
                            <h4 className="text-xs font-semibold text-[var(--muted-foreground)]">节点执行状态</h4>
                            {NODE_EXECUTION.map((n, i) => (
                              <div key={i} className="flex items-center gap-2 text-xs">
                                <span className={`w-1.5 h-1.5 rounded-full ${n.status === "running" ? "animate-pulse" : ""}`}
                                  style={{ backgroundColor: n.status === "completed" ? "#06D6A0" : n.status === "running" ? "#69E7FF" : "#6B7280" }} />
                                <span className="flex-1">{n.name}</span>
                                <span className="text-[var(--muted-foreground)]">{n.time}</span>
                              </div>
                            ))}
                          </div>
                          {/* Logs */}
                          <div className="space-y-1.5">
                            <h4 className="text-xs font-semibold text-[var(--muted-foreground)]">执行日志</h4>
                            {LOGS.map((log, i) => (
                              <div key={i} className="text-[10px] font-mono flex gap-2">
                                <span className="text-[var(--muted-foreground)]">{log.time}</span>
                                <span style={{ color: log.level === "ERROR" ? "#FF6B6B" : log.level === "WARN" ? "#FFD166" : "#6B7280" }}>{log.level}</span>
                                <span className="flex-1 text-[var(--on-surface-variant)]">{log.msg}</span>
                              </div>
                            ))}
                          </div>
                          {/* Resources */}
                          <div className="space-y-2">
                            <h4 className="text-xs font-semibold text-[var(--muted-foreground)]">资源使用</h4>
                            {[
                              { label: "CPU", value: 45 },
                              { label: "GPU", value: 72 },
                              { label: "内存", value: 38 },
                            ].map((r) => (
                              <div key={r.label} className="flex items-center gap-2 text-xs">
                                <span className="w-8 text-[var(--muted-foreground)]">{r.label}</span>
                                <div className="flex-1 h-2 rounded-full bg-[var(--muted)] overflow-hidden">
                                  <div className="h-full rounded-full" style={{ width: `${r.value}%`, backgroundColor: r.value > 70 ? "#FF6B6B" : "#7C5CFF" }} />
                                </div>
                                <span className="w-8 text-right">{r.value}%</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Templates */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold">流程模板</h3>
        <div className="grid grid-cols-4 gap-3">
          {[
            { name: "视频自动循环检测", desc: "自动拉取视频流并循环检测", uses: 23, icon: Play },
            { name: "批量图像处理", desc: "批量上传图片并执行算法链", uses: 18, icon: Workflow },
            { name: "模型训练流水线", desc: "从数据集到模型训练全流程", uses: 12, icon: Cpu },
            { name: "数据标注自动化", desc: "自动标注+人工复核", uses: 9, icon: Zap },
          ].map((t) => (
            <div key={t.name} className="glass rounded-xl p-4 hover:border-[var(--primary)]/30 transition-colors cursor-pointer group">
              <div className="w-8 h-8 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center mb-2">
                <t.icon className="w-4 h-4 text-[var(--primary)]" />
              </div>
              <h4 className="text-sm font-medium">{t.name}</h4>
              <p className="text-xs text-[var(--muted-foreground)] mt-1">{t.desc}</p>
              <p className="text-xs text-[var(--muted-foreground)] mt-2">已使用 {t.uses} 次</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
