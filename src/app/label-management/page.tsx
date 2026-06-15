"use client";

import React, { useEffect, useState } from "react";
import { Search, Plus, Palette, X, Tag, FolderOpen } from "lucide-react";

interface Label {
  id: string;
  name: string;
  description: string;
  category: string;
  color: string;
  sceneCount: number;
}

interface Scene {
  id: string;
  name: string;
  labels: { name: string; color: string }[];
  updated: string;
}

const LABELS: Label[] = [
  { id: "1", name: "车辆", description: "各类机动车辆", category: "目标", color: "#7C5CFF", sceneCount: 8 },
  { id: "2", name: "人员", description: "行人、工作人员", category: "目标", color: "#69E7FF", sceneCount: 6 },
  { id: "3", name: "火焰", description: "明火、火苗", category: "目标", color: "#FF6B6B", sceneCount: 4 },
  { id: "4", name: "烟雾", description: "各类烟雾", category: "目标", color: "#FFD166", sceneCount: 3 },
  { id: "5", name: "垂钓行为", description: "河道违规垂钓", category: "行为", color: "#06D6A0", sceneCount: 2 },
  { id: "6", name: "倒伏", description: "农作物倒伏", category: "状态", color: "#F78C6B", sceneCount: 1 },
  { id: "7", name: "病虫害", description: "作物病害虫害", category: "状态", color: "#EF476F", sceneCount: 1 },
  { id: "8", name: "安全帽", description: "人员安全帽佩戴", category: "目标", color: "#118AB2", sceneCount: 3 },
  { id: "9", name: "车牌", description: "车辆号牌识别", category: "目标", color: "#9B5DE5", sceneCount: 2 },
  { id: "10", name: "无人机", description: "空中无人机", category: "目标", color: "#00BBF9", sceneCount: 1 },
  { id: "11", name: "施工", description: "施工行为检测", category: "行为", color: "#FEE440", sceneCount: 2 },
  { id: "12", name: "入侵", description: "区域入侵检测", category: "行为", color: "#F15BB5", sceneCount: 2 },
];

const SCENES: Scene[] = [
  { id: "1", name: "交通路口监控", labels: [{ name: "车辆", color: "#7C5CFF" }, { name: "人员", color: "#69E7FF" }, { name: "车牌", color: "#9B5DE5" }], updated: "2小时前" },
  { id: "2", name: "仓库烟火检测", labels: [{ name: "火焰", color: "#FF6B6B" }, { name: "烟雾", color: "#FFD166" }, { name: "人员", color: "#69E7FF" }], updated: "1天前" },
  { id: "3", name: "河道巡检", labels: [{ name: "垂钓行为", color: "#06D6A0" }, { name: "人员", color: "#69E7FF" }, { name: "车辆", color: "#7C5CFF" }], updated: "3天前" },
  { id: "4", name: "农田监测", labels: [{ name: "病虫害", color: "#EF476F" }, { name: "倒伏", color: "#F78C6B" }], updated: "5天前" },
  { id: "5", name: "工地安全", labels: [{ name: "安全帽", color: "#118AB2" }, { name: "施工", color: "#FEE440" }, { name: "人员", color: "#69E7FF" }], updated: "1天前" },
  { id: "6", name: "园区安防", labels: [{ name: "入侵", color: "#F15BB5" }, { name: "人员", color: "#69E7FF" }, { name: "车辆", color: "#7C5CFF" }], updated: "4小时前" },
];

export default function LabelManagementPage() {
  const [mounted, setMounted] = useState(false);
  const [expandedLabelId, setExpandedLabelId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const filteredLabels = LABELS.filter((l) =>
    l.name.includes(searchQuery) || l.description.includes(searchQuery) || l.category.includes(searchQuery)
  );

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "标签总数", value: 48, icon: Tag },
          { label: "场景总数", value: 12, icon: FolderOpen },
          { label: "最近更新", value: "2小时前", icon: Palette },
          { label: "平均标签/场景", value: "4.2", icon: Tag },
        ].map((s) => (
          <div key={s.label} className="glass rounded-xl p-4 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center">
              <s.icon className="w-4.5 h-4.5 text-[var(--primary)]" />
            </div>
            <div>
              <p className="text-xs text-[var(--muted-foreground)]">{s.label}</p>
              <p className="text-lg font-bold">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Two Columns */}
      <div className="flex gap-5">
        {/* Labels */}
        <div className="flex-[3] space-y-3">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-[var(--muted-foreground)]" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索标签..."
                className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
              />
            </div>
            <button className="px-3 py-2 rounded-lg text-sm bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-[var(--on-primary)] flex items-center gap-1.5 hover:opacity-90">
              <Plus className="w-4 h-4" /> 新增标签
            </button>
          </div>

          <div className="space-y-2">
            {filteredLabels.map((label) => {
              const isExpanded = expandedLabelId === label.id;
              return (
                <div key={label.id} className="glass rounded-xl overflow-hidden">
                  <div
                    className="p-4 flex items-center gap-3 cursor-pointer hover:bg-[var(--muted)]/30 transition-colors"
                    onClick={() => setExpandedLabelId(isExpanded ? null : label.id)}
                  >
                    <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: label.color, boxShadow: `0 0 6px ${label.color}60` }} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{label.name}</span>
                        <span className={`px-1.5 py-0.5 rounded text-xs ${
                          label.category === "目标" ? "bg-[var(--primary)]/10 text-[var(--primary)]" :
                          label.category === "行为" ? "bg-[var(--accent)]/10 text-[var(--accent)]" :
                          "bg-[var(--warning)]/10 text-[var(--warning)]"
                        }`}>{label.category}</span>
                      </div>
                      <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{label.description}</p>
                    </div>
                    <span className="text-xs text-[var(--muted-foreground)]">{label.sceneCount} 场景</span>
                  </div>
                  {isExpanded && (
                    <div className="px-4 pb-4 pt-2 border-t border-[var(--outline-variant)]/50 space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs text-[var(--muted-foreground)] mb-1 block">标签名称</label>
                          <input defaultValue={label.name} className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]" />
                        </div>
                        <div>
                          <label className="text-xs text-[var(--muted-foreground)] mb-1 block">标签颜色</label>
                          <div className="flex items-center gap-2">
                            <input type="color" defaultValue={label.color} className="w-8 h-8 rounded cursor-pointer" />
                            <span className="text-xs text-[var(--muted-foreground)]">{label.color}</span>
                          </div>
                        </div>
                      </div>
                      <div>
                        <label className="text-xs text-[var(--muted-foreground)] mb-1 block">标签描述</label>
                        <input defaultValue={label.description} className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]" />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Scenes */}
        <div className="flex-[2] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">场景管理</h3>
            <button className="px-3 py-1.5 rounded-lg text-xs bg-[var(--muted)] text-[var(--on-surface)] flex items-center gap-1 hover:bg-[var(--surface-container-high)]">
              <Plus className="w-3.5 h-3.5" /> 新增场景
            </button>
          </div>
          <div className="space-y-2">
            {SCENES.map((scene) => (
              <div key={scene.id} className="glass rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium text-sm">{scene.name}</h4>
                  <span className="text-xs text-[var(--muted-foreground)]">{scene.updated}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {scene.labels.map((l) => (
                    <span
                      key={l.name}
                      className="px-2 py-0.5 rounded-full text-xs flex items-center gap-1"
                      style={{ backgroundColor: `${l.color}20`, color: l.color }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: l.color }} />
                      {l.name}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Category Distribution */}
          <div className="glass rounded-xl p-4 space-y-3">
            <h4 className="text-sm font-semibold">类别分布</h4>
            {[
              { label: "目标", count: 20, pct: 48, color: "#7C5CFF" },
              { label: "行为", count: 8, pct: 19, color: "#69E7FF" },
              { label: "状态", count: 4, pct: 10, color: "#FFD166" },
              { label: "场景", count: 16, pct: 38, color: "#06D6A0" },
            ].map((c) => (
              <div key={c.label} className="flex items-center gap-3">
                <span className="text-xs w-10 text-[var(--muted-foreground)]">{c.label}</span>
                <div className="flex-1 h-3 rounded-full bg-[var(--muted)] overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${c.pct}%`, backgroundColor: c.color }} />
                </div>
                <span className="text-xs w-8 text-right">{c.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
