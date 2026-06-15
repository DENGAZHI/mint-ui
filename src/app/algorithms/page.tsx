"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Brain,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Pencil,
  X,
  Check,
} from "lucide-react";
import { algorithmApi, initData } from "@/lib/api";

interface Algorithm {
  id: string;
  name: string;
  algorithm_type: string;
  input_format: string;
  output_schema: Record<string, unknown> | null;
  run_mode: string;
  priority: number;
  is_enabled: boolean;
  description: string | null;
  created_at: string;
}

const TYPE_OPTIONS = ["低点", "高点", "无人机", "通用"];
const RUN_MODE_OPTIONS = ["常驻小模型", "按需调用", "大模型兜底"];
const FORMAT_OPTIONS = ["图片", "视频帧", "图片/视频帧"];

const TYPE_BADGE: Record<string, string> = {
  低点: "bg-blue-50 text-blue-700",
  高点: "bg-purple-50 text-purple-700",
  无人机: "bg-amber-50 text-amber-700",
  通用: "bg-gray-50 text-gray-700",
};

const MODE_BADGE: Record<string, string> = {
  常驻小模型: "bg-emerald-50 text-emerald-700",
  按需调用: "bg-blue-50 text-blue-700",
  大模型兜底: "bg-orange-50 text-orange-700",
};

export default function AlgorithmsPage() {
  const [algorithms, setAlgorithms] = useState<Algorithm[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    algorithm_type: "低点",
    input_format: "图片",
    run_mode: "按需调用",
    priority: 5,
    description: "",
  });

  const loadAlgorithms = useCallback(async () => {
    try {
      await initData();
      const data = await algorithmApi.list();
      setAlgorithms((data as unknown as Algorithm[]).sort((a, b) => b.priority - a.priority));
    } catch (err) {
      console.error("加载算法列表失败:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlgorithms();
  }, [loadAlgorithms]);

  const handleCreate = async () => {
    if (!form.name.trim()) return;
    try {
      await algorithmApi.create(form);
      setShowForm(false);
      setForm({ name: "", algorithm_type: "低点", input_format: "图片", run_mode: "按需调用", priority: 5, description: "" });
      loadAlgorithms();
    } catch (err) {
      console.error("创建算法失败:", err);
    }
  };

  const handleUpdate = async (id: string, updates: Partial<Algorithm>) => {
    try {
      await algorithmApi.update(id, updates);
      loadAlgorithms();
    } catch (err) {
      console.error("更新算法失败:", err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除该算法吗？")) return;
    try {
      await algorithmApi.delete(id);
      loadAlgorithms();
    } catch (err) {
      console.error("删除算法失败:", err);
    }
  };

  const handlePriorityChange = async (id: string, direction: "up" | "down") => {
    const algo = algorithms.find((a) => a.id === id);
    if (!algo) return;
    const newPriority = direction === "up" ? algo.priority + 1 : Math.max(0, algo.priority - 1);
    await handleUpdate(id, { priority: newPriority });
  };

  const startEdit = (algo: Algorithm) => {
    setEditingId(algo.id);
    setForm({
      name: algo.name,
      algorithm_type: algo.algorithm_type,
      input_format: algo.input_format,
      run_mode: algo.run_mode,
      priority: algo.priority,
      description: algo.description || "",
    });
    setShowForm(true);
  };

  const handleEditSave = async () => {
    if (!editingId) return;
    try {
      await algorithmApi.update(editingId, form);
      setEditingId(null);
      setShowForm(false);
      setForm({ name: "", algorithm_type: "低点", input_format: "图片", run_mode: "按需调用", priority: 5, description: "" });
      loadAlgorithms();
    } catch (err) {
      console.error("更新算法失败:", err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[var(--foreground)]">算法管理</h1>
          <p className="text-sm text-[var(--muted-foreground)] mt-1">注册、配置和调度算法</p>
        </div>
        <button
          onClick={() => {
            setEditingId(null);
            setForm({ name: "", algorithm_type: "低点", input_format: "图片", run_mode: "按需调用", priority: 5, description: "" });
            setShowForm(true);
          }}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--primary)] text-white text-sm font-medium hover:bg-[#2563EB] transition-colors"
        >
          <Plus className="w-4 h-4" />
          新增算法
        </button>
      </div>

      {/* 新增/编辑表单 */}
      {showForm && (
        <div className="bg-white rounded-xl border border-[var(--border)] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[var(--foreground)]">
              {editingId ? "编辑算法" : "新增算法"}
            </h3>
            <button
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="p-1 rounded hover:bg-[var(--muted)]"
            >
              <X className="w-4 h-4 text-[var(--muted-foreground)]" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">算法名称</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 focus:border-[var(--primary)]"
                placeholder="例如: vehicle_detect"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">算法类型</label>
              <select
                value={form.algorithm_type}
                onChange={(e) => setForm((f) => ({ ...f, algorithm_type: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 focus:border-[var(--primary)]"
              >
                {TYPE_OPTIONS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">输入格式</label>
              <select
                value={form.input_format}
                onChange={(e) => setForm((f) => ({ ...f, input_format: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 focus:border-[var(--primary)]"
              >
                {FORMAT_OPTIONS.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">运行模式</label>
              <select
                value={form.run_mode}
                onChange={(e) => setForm((f) => ({ ...f, run_mode: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 focus:border-[var(--primary)]"
              >
                {RUN_MODE_OPTIONS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">优先级</label>
              <input
                type="number"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: parseInt(e.target.value) || 0 }))}
                className="w-full px-3 py-2 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 focus:border-[var(--primary)]"
                min={0}
                max={100}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">描述</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 focus:border-[var(--primary)]"
                placeholder="算法用途说明"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <button
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="px-4 py-2 text-sm rounded-lg border border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)] transition-colors"
            >
              取消
            </button>
            <button
              onClick={editingId ? handleEditSave : handleCreate}
              disabled={!form.name.trim()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--primary)] text-white text-sm font-medium hover:bg-[#2563EB] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Check className="w-4 h-4" />
              {editingId ? "保存修改" : "创建算法"}
            </button>
          </div>
        </div>
      )}

      {/* 算法列表 */}
      <div className="bg-white rounded-xl border border-[var(--border)] overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-[var(--muted-foreground)]">
            <div className="animate-spin w-6 h-6 border-2 border-[var(--primary)] border-t-transparent rounded-full mx-auto mb-3" />
            <p className="text-sm">加载中...</p>
          </div>
        ) : algorithms.length === 0 ? (
          <div className="p-12 text-center text-[var(--muted-foreground)]">
            <Brain className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-sm">暂无算法</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--muted)]">
                  <th className="text-left text-xs font-medium text-[var(--muted-foreground)] px-4 py-3">算法名称</th>
                  <th className="text-left text-xs font-medium text-[var(--muted-foreground)] px-4 py-3">类型</th>
                  <th className="text-left text-xs font-medium text-[var(--muted-foreground)] px-4 py-3">输入格式</th>
                  <th className="text-left text-xs font-medium text-[var(--muted-foreground)] px-4 py-3">运行模式</th>
                  <th className="text-center text-xs font-medium text-[var(--muted-foreground)] px-4 py-3">优先级</th>
                  <th className="text-center text-xs font-medium text-[var(--muted-foreground)] px-4 py-3">状态</th>
                  <th className="text-center text-xs font-medium text-[var(--muted-foreground)] px-4 py-3">操作</th>
                </tr>
              </thead>
              <tbody>
                {algorithms.map((algo) => (
                  <tr key={algo.id} className="border-b border-[var(--border)] last:border-0 hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <div>
                        <p className="text-sm font-medium text-[var(--foreground)] font-mono">{algo.name}</p>
                        {algo.description && (
                          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{algo.description}</p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${TYPE_BADGE[algo.algorithm_type] || TYPE_BADGE["通用"]}`}>
                        {algo.algorithm_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-[var(--foreground)]">{algo.input_format}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${MODE_BADGE[algo.run_mode] || MODE_BADGE["按需调用"]}`}>
                        {algo.run_mode}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => handlePriorityChange(algo.id, "up")}
                          className="p-0.5 rounded hover:bg-[var(--muted)]"
                        >
                          <ArrowUp className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
                        </button>
                        <span className="text-sm font-mono text-[var(--foreground)] w-6 text-center">{algo.priority}</span>
                        <button
                          onClick={() => handlePriorityChange(algo.id, "down")}
                          className="p-0.5 rounded hover:bg-[var(--muted)]"
                        >
                          <ArrowDown className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => handleUpdate(algo.id, { is_enabled: !algo.is_enabled })}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                          algo.is_enabled ? "bg-[var(--success)]" : "bg-gray-300"
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            algo.is_enabled ? "translate-x-4.5" : "translate-x-0.5"
                          }`}
                        />
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => startEdit(algo)}
                          className="p-1.5 rounded hover:bg-blue-50 text-[var(--primary)]"
                          title="编辑"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(algo.id)}
                          className="p-1.5 rounded hover:bg-red-50 text-[var(--destructive)]"
                          title="删除"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
