"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Search, Plus, Palette, X, Tag, FolderOpen, Trash2, Edit3, Check, AlertCircle } from "lucide-react";

interface LabelItem {
  id: string;
  name: string;
  description: string;
  category: string;
  color: string;
  is_enabled: boolean;
  created_at: string;
  scene_count?: number;
}

interface SceneItem {
  id: string;
  name: string;
  description: string;
  category: string;
  labels: LabelItem[];
  created_at: string;
}

const CATEGORIES = ["目标", "行为", "状态"];
const DEFAULT_COLORS = ["#3B82F6", "#10B981", "#EF4444", "#F59E0B", "#8B5CF6", "#EC4899", "#06B6D4", "#6366F1", "#14B8A6", "#A855F7", "#DC2626", "#84CC16"];

export default function LabelManagementPage() {
  const [mounted, setMounted] = useState(false);
  const [labels, setLabels] = useState<LabelItem[]>([]);
  const [scenes, setScenes] = useState<SceneItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedLabelId, setExpandedLabelId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState<Partial<LabelItem> | null>(null);
  const [showNewLabel, setShowNewLabel] = useState(false);
  const [showNewScene, setShowNewScene] = useState(false);
  const [newSceneName, setNewSceneName] = useState("");
  const [newSceneDesc, setNewSceneDesc] = useState("");
  const [selectedSceneLabels, setSelectedSceneLabels] = useState<string[]>([]);
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [editingSceneLabels, setEditingSceneLabels] = useState<string[]>([]);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [labelsRes, scenesRes] = await Promise.all([
        fetch("/api/labels"),
        fetch("/api/scenes?with_labels=true"),
      ]);
      const labelsJson = await labelsRes.json();
      const scenesJson = await scenesRes.json();
      if (labelsJson.success) setLabels(labelsJson.data || []);
      if (scenesJson.success) setScenes(scenesJson.data || []);
      setError("");
    } catch (err) {
      console.error("Failed to load data:", err);
      setError("加载数据失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    loadData();
  }, [loadData]);

  // Label CRUD
  const createLabel = async () => {
    if (!editingLabel?.name) return;
    try {
      const res = await fetch("/api/labels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editingLabel.name,
          description: editingLabel.description || "",
          category: editingLabel.category || "目标",
          color: editingLabel.color || "#7C5CFF",
        }),
      });
      const json = await res.json();
      if (json.success) {
        setShowNewLabel(false);
        setEditingLabel(null);
        loadData();
      } else {
        setError(json.error || "创建失败");
      }
    } catch { setError("网络错误"); }
  };

  const updateLabel = async (id: string, data: Partial<LabelItem>) => {
    try {
      const res = await fetch(`/api/labels?id=${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (json.success) {
        setExpandedLabelId(null);
        loadData();
      } else {
        setError(json.error || "更新失败");
      }
    } catch { setError("网络错误"); }
  };

  const deleteLabel = async (id: string) => {
    if (!confirm("确定删除此标签？删除后检测时将不再识别此标签。")) return;
    try {
      const res = await fetch(`/api/labels?id=${id}`, { method: "DELETE" });
      const json = await res.json();
      if (json.success) loadData();
      else setError(json.error || "删除失败");
    } catch { setError("网络错误"); }
  };

  // Scene CRUD
  const createScene = async () => {
    if (!newSceneName) return;
    try {
      const res = await fetch("/api/scenes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newSceneName,
          description: newSceneDesc,
          label_ids: selectedSceneLabels,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setShowNewScene(false);
        setNewSceneName("");
        setNewSceneDesc("");
        setSelectedSceneLabels([]);
        loadData();
      } else {
        setError(json.error || "创建失败");
      }
    } catch { setError("网络错误"); }
  };

  const deleteScene = async (id: string) => {
    if (!confirm("确定删除此场景？")) return;
    try {
      const res = await fetch(`/api/scenes?id=${id}`, { method: "DELETE" });
      const json = await res.json();
      if (json.success) loadData();
      else setError(json.error || "删除失败");
    } catch { setError("网络错误"); }
  };

  const updateSceneLabels = async (sceneId: string, labelIds: string[]) => {
    try {
      const res = await fetch("/api/scenes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: sceneId, label_ids: labelIds }),
      });
      const json = await res.json();
      if (json.success) {
        setEditingSceneId(null);
        setEditingSceneLabels([]);
        loadData();
      } else {
        setError(json.error || "更新失败");
      }
    } catch { setError("网络错误"); }
  };

  if (!mounted) return null;

  const filteredLabels = labels.filter((l) =>
    l.name.includes(searchQuery) || (l.description || "").includes(searchQuery) || l.category.includes(searchQuery)
  );

  const labelsByCategory = labels.reduce<Record<string, number>>((acc, l) => {
    acc[l.category] = (acc[l.category] || 0) + 1;
    return acc;
  }, {});
  const maxCatCount = Math.max(...Object.values(labelsByCategory), 1);

  return (
    <div className="space-y-5">
      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg border border-[var(--error)]/30 bg-[var(--error)]/5 text-xs text-[var(--error)]">
          <AlertCircle className="w-4 h-4" /> {error}
          <button onClick={() => setError("")} className="ml-auto"><X className="w-3 h-3" /></button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "标签总数", value: labels.length, icon: Tag },
          { label: "场景总数", value: scenes.length, icon: FolderOpen },
          { label: "已启用", value: labels.filter((l) => l.is_enabled).length, icon: Check },
          { label: "平均标签/场景", value: scenes.length ? (labels.length / scenes.length).toFixed(1) : "0", icon: Palette },
        ].map((s) => (
          <div key={s.label} className="glass rounded-xl p-4 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center">
              <s.icon className="w-4 h-4 text-[var(--primary)]" />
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
            <button
              onClick={() => { setShowNewLabel(true); setEditingLabel({ name: "", description: "", category: "目标", color: DEFAULT_COLORS[labels.length % DEFAULT_COLORS.length] }); }}
              className="px-3 py-2 rounded-lg text-sm bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-[var(--on-primary)] flex items-center gap-1.5 hover:opacity-90"
            >
              <Plus className="w-4 h-4" /> 新增标签
            </button>
          </div>

          {/* New Label Form */}
          {showNewLabel && editingLabel && (
            <div className="glass rounded-xl p-4 space-y-3 border border-[var(--primary)]/30">
              <h4 className="text-sm font-semibold">新增标签</h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] mb-1 block">标签名称 *</label>
                  <input
                    value={editingLabel.name || ""}
                    onChange={(e) => setEditingLabel({ ...editingLabel, name: e.target.value })}
                    placeholder="如：车辆、火焰、垂钓行为"
                    className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] mb-1 block">类别</label>
                  <div className="flex gap-1.5">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setEditingLabel({ ...editingLabel, category: cat })}
                        className={`px-2.5 py-1.5 rounded-md text-xs ${
                          editingLabel.category === cat
                            ? "bg-[var(--primary)] text-[var(--on-primary)]"
                            : "bg-[var(--muted)] text-[var(--muted-foreground)]"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1 block">描述</label>
                <input
                  value={editingLabel.description || ""}
                  onChange={(e) => setEditingLabel({ ...editingLabel, description: e.target.value })}
                  placeholder="标签描述，帮助大模型更准确地识别"
                  className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                />
              </div>
              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1 block">颜色</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={editingLabel.color || "#7C5CFF"} onChange={(e) => setEditingLabel({ ...editingLabel, color: e.target.value })} className="w-8 h-8 rounded cursor-pointer" />
                  <div className="flex gap-1.5">
                    {DEFAULT_COLORS.map((c) => (
                      <button key={c} onClick={() => setEditingLabel({ ...editingLabel, color: c })} className={`w-5 h-5 rounded-full ${editingLabel.color === c ? "ring-2 ring-white ring-offset-1 ring-offset-[var(--background)]" : ""}`} style={{ backgroundColor: c }} />
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => { setShowNewLabel(false); setEditingLabel(null); }} className="px-3 py-1.5 rounded-lg text-xs bg-[var(--muted)] text-[var(--on-surface)]">取消</button>
                <button onClick={createLabel} disabled={!editingLabel.name} className="px-3 py-1.5 rounded-lg text-xs bg-[var(--primary)] text-[var(--on-primary)] disabled:opacity-50">创建</button>
              </div>
            </div>
          )}

          {/* Label List */}
          {loading ? (
            <div className="glass rounded-xl p-8 text-center text-sm text-[var(--muted-foreground)]">加载中...</div>
          ) : (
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
                          {!label.is_enabled && <span className="px-1.5 py-0.5 rounded text-xs bg-[var(--muted)] text-[var(--muted-foreground)]">已禁用</span>}
                        </div>
                        <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{label.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => { e.stopPropagation(); deleteLabel(label.id); }}
                          className="p-1 rounded hover:bg-[var(--error)]/10 text-[var(--muted-foreground)] hover:text-[var(--error)] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {isExpanded && (
                      <EditLabelForm label={label} onSave={(data) => updateLabel(label.id, data)} onCancel={() => setExpandedLabelId(null)} />
                    )}
                  </div>
                );
              })}
              {filteredLabels.length === 0 && (
                <div className="glass rounded-xl p-8 text-center text-sm text-[var(--muted-foreground)]">
                  {searchQuery ? "未找到匹配的标签" : "暂无标签，点击上方按钮创建"}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Scenes */}
        <div className="flex-[2] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">场景管理</h3>
            <button
              onClick={() => setShowNewScene(true)}
              className="px-3 py-1.5 rounded-lg text-xs bg-[var(--muted)] text-[var(--on-surface)] flex items-center gap-1 hover:bg-[var(--surface-container-high)]"
            >
              <Plus className="w-3.5 h-3.5" /> 新增场景
            </button>
          </div>

          {/* New Scene Form */}
          {showNewScene && (
            <div className="glass rounded-xl p-4 space-y-3 border border-[var(--primary)]/30">
              <h4 className="text-sm font-semibold">新增场景</h4>
              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1 block">场景名称 *</label>
                <input
                  value={newSceneName}
                  onChange={(e) => setNewSceneName(e.target.value)}
                  placeholder="如：交通路口监控"
                  className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                />
              </div>
              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1 block">场景描述</label>
                <input
                  value={newSceneDesc}
                  onChange={(e) => setNewSceneDesc(e.target.value)}
                  placeholder="场景描述"
                  className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                />
              </div>
              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1 block">选择标签</label>
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                  {labels.filter((l) => l.is_enabled).map((label) => (
                    <button
                      key={label.id}
                      onClick={() => setSelectedSceneLabels((prev) => prev.includes(label.id) ? prev.filter((id) => id !== label.id) : [...prev, label.id])}
                      className={`px-2.5 py-1 rounded-md text-xs transition-colors flex items-center gap-1 ${
                        selectedSceneLabels.includes(label.id) ? "text-white" : "bg-[var(--muted)] text-[var(--muted-foreground)]"
                      }`}
                      style={selectedSceneLabels.includes(label.id) ? { backgroundColor: label.color } : undefined}
                    >
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: label.color }} />
                      {label.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => { setShowNewScene(false); setNewSceneName(""); setSelectedSceneLabels([]); }} className="px-3 py-1.5 rounded-lg text-xs bg-[var(--muted)] text-[var(--on-surface)]">取消</button>
                <button onClick={createScene} disabled={!newSceneName} className="px-3 py-1.5 rounded-lg text-xs bg-[var(--primary)] text-[var(--on-primary)] disabled:opacity-50">创建</button>
              </div>
            </div>
          )}

          {/* Scene List */}
          <div className="space-y-2">
            {scenes.map((scene) => (
              <div key={scene.id} className="glass rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium text-sm">{scene.name}</h4>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--muted-foreground)]">{scene.labels?.length || 0} 个标签</span>
                    <button
                      onClick={() => { setEditingSceneId(scene.id); setEditingSceneLabels(scene.labels?.map((l) => l.id) || []); }}
                      className="p-1 rounded hover:bg-[var(--primary)]/10 text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteScene(scene.id)}
                      className="p-1 rounded hover:bg-[var(--error)]/10 text-[var(--muted-foreground)] hover:text-[var(--error)] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {scene.description && <p className="text-xs text-[var(--muted-foreground)]">{scene.description}</p>}
                {editingSceneId === scene.id ? (
                  <div className="space-y-2 pt-1 border-t border-white/[0.06]">
                    <label className="text-xs text-[var(--muted-foreground)] block">编辑标签绑定</label>
                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                      {labels.filter((l) => l.is_enabled).map((label) => (
                        <button
                          key={label.id}
                          onClick={() => setEditingSceneLabels((prev) => prev.includes(label.id) ? prev.filter((id) => id !== label.id) : [...prev, label.id])}
                          className={`px-2.5 py-1 rounded-md text-xs transition-colors flex items-center gap-1 ${
                            editingSceneLabels.includes(label.id) ? "text-white" : "bg-[var(--muted)] text-[var(--muted-foreground)]"
                          }`}
                          style={editingSceneLabels.includes(label.id) ? { backgroundColor: label.color } : undefined}
                        >
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: label.color }} />
                          {label.name}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button onClick={() => { setEditingSceneId(null); setEditingSceneLabels([]); }} className="px-2.5 py-1 rounded-lg text-xs bg-[var(--muted)] text-[var(--on-surface)]">取消</button>
                      <button onClick={() => updateSceneLabels(scene.id, editingSceneLabels)} className="px-2.5 py-1 rounded-lg text-xs bg-[var(--primary)] text-[var(--on-primary)]">保存</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {scene.labels?.map((l) => (
                      <span
                        key={l.id}
                        className="px-2 py-0.5 rounded-full text-xs flex items-center gap-1"
                        style={{ backgroundColor: `${l.color}20`, color: l.color }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: l.color }} />
                        {l.name}
                      </span>
                    ))}
                    {(!scene.labels || scene.labels.length === 0) && (
                      <span className="text-xs text-[var(--muted-foreground)]/60">未绑定标签，点击编辑按钮添加</span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Category Distribution */}
          <div className="glass rounded-xl p-4 space-y-3">
            <h4 className="text-sm font-semibold">类别分布</h4>
            {Object.entries(labelsByCategory).map(([cat, count]) => (
              <div key={cat} className="flex items-center gap-3">
                <span className="text-xs w-10 text-[var(--muted-foreground)]">{cat}</span>
                <div className="flex-1 h-3 rounded-full bg-[var(--muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${(count / maxCatCount) * 100}%`,
                      backgroundColor: cat === "目标" ? "#7C5CFF" : cat === "行为" ? "#69E7FF" : "#FFD166",
                    }}
                  />
                </div>
                <span className="text-xs w-8 text-right">{count}</span>
              </div>
            ))}
            {Object.keys(labelsByCategory).length === 0 && (
              <p className="text-xs text-[var(--muted-foreground)] text-center">暂无数据</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Edit label form component
function EditLabelForm({ label, onSave, onCancel }: { label: LabelItem; onSave: (data: Partial<LabelItem>) => void; onCancel: () => void }) {
  const [form, setForm] = useState({
    name: label.name,
    description: label.description || "",
    category: label.category,
    color: label.color,
    is_enabled: label.is_enabled,
  });

  return (
    <div className="px-4 pb-4 pt-2 border-t border-[var(--outline-variant)]/50 space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-[var(--muted-foreground)] mb-1 block">标签名称</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]" />
        </div>
        <div>
          <label className="text-xs text-[var(--muted-foreground)] mb-1 block">类别</label>
          <div className="flex gap-1.5">
            {CATEGORIES.map((cat) => (
              <button key={cat} onClick={() => setForm({ ...form, category: cat })} className={`px-2.5 py-1.5 rounded-md text-xs ${form.category === cat ? "bg-[var(--primary)] text-[var(--on-primary)]" : "bg-[var(--muted)] text-[var(--muted-foreground)]"}`}>{cat}</button>
            ))}
          </div>
        </div>
      </div>
      <div>
        <label className="text-xs text-[var(--muted-foreground)] mb-1 block">描述</label>
        <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]" />
      </div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <label className="text-xs text-[var(--muted-foreground)]">颜色</label>
          <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="w-6 h-6 rounded cursor-pointer" />
          <div className="flex gap-1">
            {DEFAULT_COLORS.slice(0, 8).map((c) => (
              <button key={c} onClick={() => setForm({ ...form, color: c })} className={`w-4 h-4 rounded-full ${form.color === c ? "ring-1 ring-white" : ""}`} style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs text-[var(--muted-foreground)]">启用</label>
          <button
            onClick={() => setForm({ ...form, is_enabled: !form.is_enabled })}
            className={`w-9 h-5 rounded-full transition-colors ${form.is_enabled ? "bg-[var(--primary)]" : "bg-[var(--muted)]"}`}
          >
            <span className={`block w-4 h-4 rounded-full bg-white transition-transform ${form.is_enabled ? "translate-x-4.5" : "translate-x-0.5"}`} />
          </button>
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button onClick={onCancel} className="px-3 py-1.5 rounded-lg text-xs bg-[var(--muted)] text-[var(--on-surface)]">取消</button>
        <button onClick={() => onSave(form)} className="px-3 py-1.5 rounded-lg text-xs bg-[var(--primary)] text-[var(--on-primary)]">保存</button>
      </div>
    </div>
  );
}
