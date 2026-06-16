'use client';

import { useState, useEffect } from 'react';
import { modelApi } from '@/lib/api';

interface Model {
  id: string;
  name: string;
  provider: string;
  model_id: string;
  description: string;
  is_multimodal: boolean;
  max_tokens: number;
  input_price_per_1k: number;
  output_price_per_1k: number;
  is_default: boolean;
  is_enabled: boolean;
  config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

interface ModelForm {
  name: string;
  provider: string;
  model_id: string;
  description: string;
  is_multimodal: boolean;
  max_tokens: number;
  input_price_per_1k: number;
  output_price_per_1k: number;
  is_default: boolean;
  is_enabled: boolean;
}

const EMPTY_FORM: ModelForm = {
  name: '',
  provider: 'doubao',
  model_id: '',
  description: '',
  is_multimodal: true,
  max_tokens: 4096,
  input_price_per_1k: 0,
  output_price_per_1k: 0,
  is_default: false,
  is_enabled: true,
};

const PROVIDERS = [
  { value: 'doubao', label: '豆包 (Doubao)' },
  { value: 'deepseek', label: 'DeepSeek' },
  { value: 'kimi', label: 'Kimi' },
  { value: 'openai', label: 'OpenAI' },
  { value: 'other', label: '其他' },
];

export default function ModelManagementPage() {
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ModelForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadModels();
  }, []);

  const loadModels = async () => {
    try {
      setLoading(true);
      const data = await modelApi.list();
      setModels((data || []) as unknown as Model[]);
    } catch {
      setError('加载模型列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (model: Model) => {
    setEditingId(model.id);
    setForm({
      name: model.name,
      provider: model.provider,
      model_id: model.model_id,
      description: model.description || '',
      is_multimodal: model.is_multimodal,
      max_tokens: model.max_tokens,
      input_price_per_1k: Number(model.input_price_per_1k) || 0,
      output_price_per_1k: Number(model.output_price_per_1k) || 0,
      is_default: model.is_default,
      is_enabled: model.is_enabled,
    });
    setShowForm(true);
  };

  const handleAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.model_id) {
      setError('模型名称和模型ID不能为空');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await modelApi.update(editingId, form as unknown as Record<string, unknown>);
      } else {
        await modelApi.create(form as unknown as Record<string, unknown>);
      }
      setShowForm(false);
      setEditingId(null);
      loadModels();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('确认删除此模型?')) return;
    try {
      await modelApi.delete(id);
      loadModels();
    } catch {
      setError('删除失败');
    }
  };

  const handleToggleEnabled = async (model: Model) => {
    try {
      await modelApi.update(model.id, { is_enabled: !model.is_enabled } as unknown as Record<string, unknown>);
      loadModels();
    } catch {
      setError('更新失败');
    }
  };

  const handleSetDefault = async (model: Model) => {
    try {
      await modelApi.update(model.id, { is_default: true } as unknown as Record<string, unknown>);
      loadModels();
    } catch {
      setError('设置默认模型失败');
    }
  };

  const getProviderLabel = (provider: string) => {
    return PROVIDERS.find((p) => p.value === provider)?.label || provider;
  };

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">模型配置</h1>
            <p className="text-sm text-white/40 mt-1">管理多模态识别模型，配置单价和默认模型</p>
          </div>
          <button
            onClick={handleAdd}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all"
            style={{ background: 'linear-gradient(135deg, #7C5CFF, #69E7FF)' }}
          >
            + 添加模型
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-4 bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-sm text-red-400">
            {error}
          </div>
        )}

        {/* Model list */}
        {loading ? (
          <div className="text-center py-20 text-white/30">加载中...</div>
        ) : models.length === 0 ? (
          <div className="text-center py-20 text-white/30">暂无模型，请点击上方按钮添加</div>
        ) : (
          <div className="grid gap-4">
            {models.map((model) => (
              <div
                key={model.id}
                className={`bg-white/[0.04] backdrop-blur-md border rounded-2xl p-5 transition-all ${
                  model.is_default ? 'border-[#7C5CFF]/50 shadow-[0_0_20px_#7C5CFF15]' : 'border-white/[0.08]'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold text-white">{model.name}</h3>
                      {model.is_default && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#7C5CFF] text-white">
                          默认
                        </span>
                      )}
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        model.is_enabled
                          ? 'bg-[#62FAD3]/20 text-[#62FAD3]'
                          : 'bg-white/10 text-white/30'
                      }`}>
                        {model.is_enabled ? '已启用' : '已禁用'}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-4 text-sm">
                      <div>
                        <span className="text-white/30">供应商</span>
                        <p className="text-white/70 mt-0.5">{getProviderLabel(model.provider)}</p>
                      </div>
                      <div>
                        <span className="text-white/30">模型 ID</span>
                        <p className="text-white/70 mt-0.5 font-mono text-xs">{model.model_id}</p>
                      </div>
                      <div>
                        <span className="text-white/30">输入价格</span>
                        <p className="text-[#69E7FF] mt-0.5">{Number(model.input_price_per_1k).toFixed(4)} 元/千tokens</p>
                      </div>
                      <div>
                        <span className="text-white/30">输出价格</span>
                        <p className="text-[#69E7FF] mt-0.5">{Number(model.output_price_per_1k).toFixed(4)} 元/千tokens</p>
                      </div>
                    </div>
                    {model.description && (
                      <p className="text-xs text-white/30 mt-2">{model.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 ml-4 shrink-0">
                    {!model.is_default && model.is_enabled && (
                      <button
                        onClick={() => handleSetDefault(model)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#7C5CFF]/10 text-[#7C5CFF] hover:bg-[#7C5CFF]/20 transition-colors"
                      >
                        设为默认
                      </button>
                    )}
                    <button
                      onClick={() => handleToggleEnabled(model)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        model.is_enabled
                          ? 'bg-white/[0.06] text-white/40 hover:text-white/60'
                          : 'bg-[#62FAD3]/10 text-[#62FAD3] hover:bg-[#62FAD3]/20'
                      }`}
                    >
                      {model.is_enabled ? '禁用' : '启用'}
                    </button>
                    <button
                      onClick={() => handleEdit(model)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.06] text-white/40 hover:text-white/60 transition-colors"
                    >
                      编辑
                    </button>
                    <button
                      onClick={() => handleDelete(model.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                    >
                      删除
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Add/Edit modal */}
        {showForm && (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
            <div
              className="bg-[#0D1117] border border-white/[0.08] rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-lg font-semibold text-white mb-5">
                {editingId ? '编辑模型' : '添加模型'}
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="text-sm text-white/50 mb-1.5 block">模型名称 *</label>
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="如：Doubao Seed 2.0 Pro"
                    className="w-full bg-white/[0.06] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/50"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm text-white/50 mb-1.5 block">供应商</label>
                    <select
                      value={form.provider}
                      onChange={(e) => setForm({ ...form, provider: e.target.value })}
                      className="w-full bg-white/[0.06] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/50"
                    >
                      {PROVIDERS.map((p) => (
                        <option key={p.value} value={p.value}>{p.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm text-white/50 mb-1.5 block">最大 tokens</label>
                    <input
                      type="number"
                      value={form.max_tokens}
                      onChange={(e) => setForm({ ...form, max_tokens: parseInt(e.target.value) || 4096 })}
                      className="w-full bg-white/[0.06] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/50"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm text-white/50 mb-1.5 block">模型 ID *</label>
                  <input
                    value={form.model_id}
                    onChange={(e) => setForm({ ...form, model_id: e.target.value })}
                    placeholder="如：doubao-seed-2-0-pro-260215"
                    className="w-full bg-white/[0.06] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white font-mono placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/50"
                  />
                </div>

                <div>
                  <label className="text-sm text-white/50 mb-1.5 block">描述</label>
                  <input
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="可选描述"
                    className="w-full bg-white/[0.06] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/50"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm text-white/50 mb-1.5 block">输入价格 (元/千tokens)</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={form.input_price_per_1k}
                      onChange={(e) => setForm({ ...form, input_price_per_1k: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white/[0.06] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/50"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-white/50 mb-1.5 block">输出价格 (元/千tokens)</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={form.output_price_per_1k}
                      onChange={(e) => setForm({ ...form, output_price_per_1k: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white/[0.06] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/50"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_multimodal}
                      onChange={(e) => setForm({ ...form, is_multimodal: e.target.checked })}
                      className="accent-[#7C5CFF]"
                    />
                    <span className="text-sm text-white/60">多模态</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_default}
                      onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
                      className="accent-[#7C5CFF]"
                    />
                    <span className="text-sm text-white/60">默认模型</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_enabled}
                      onChange={(e) => setForm({ ...form, is_enabled: e.target.checked })}
                      className="accent-[#7C5CFF]"
                    />
                    <span className="text-sm text-white/60">启用</span>
                  </label>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowForm(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium bg-white/[0.06] text-white/50 hover:text-white/70 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-40"
                  style={{ background: 'linear-gradient(135deg, #7C5CFF, #69E7FF)' }}
                >
                  {saving ? '保存中...' : '保存'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
