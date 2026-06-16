'use client';

import { useState, useEffect } from 'react';
import { tokenUsageApi, modelApi } from '@/lib/api';

interface TokenRecord {
  id: string;
  task_id: string;
  model_id: string;
  model_name: string;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  input_cost: number;
  output_cost: number;
  total_cost: number;
  image_count: number;
  labels_used: string[];
  output_mode: string;
  created_at: string;
}

interface TokenStats {
  total_requests: number;
  total_input_tokens: number;
  total_output_tokens: number;
  total_tokens: number;
  total_input_cost: number;
  total_output_cost: number;
  total_cost: number;
  total_images: number;
  by_model: Record<string, { count: number; tokens: number; cost: number }>;
}

interface Model {
  id: string;
  name: string;
  model_id: string;
  provider: string;
}

const DAY_OPTIONS = [
  { value: 7, label: '近7天' },
  { value: 30, label: '近30天' },
  { value: 90, label: '近90天' },
];

export default function TokenUsagePage() {
  const [records, setRecords] = useState<TokenRecord[]>([]);
  const [stats, setStats] = useState<TokenStats | null>(null);
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [selectedDays, setSelectedDays] = useState(30);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 20;

  useEffect(() => {
    loadModels();
  }, []);

  useEffect(() => {
    loadData();
  }, [selectedModel, selectedDays, page]);

  const loadModels = async () => {
    try {
      const data = await modelApi.list();
      setModels((data || []) as unknown as Model[]);
    } catch { /* ignore */ }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await tokenUsageApi.list({
        model_id: selectedModel || undefined,
        days: selectedDays,
        page,
        page_size: pageSize,
      });
      setRecords((data?.records || []) as unknown as TokenRecord[]);
      setStats((data?.stats || null) as unknown as TokenStats);
      setTotal(data?.total || 0);
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  };

  const formatCost = (cost: number) => {
    if (cost < 0.01) return cost.toFixed(6);
    if (cost < 1) return cost.toFixed(4);
    return cost.toFixed(2);
  };

  const formatTokens = (tokens: number) => {
    if (tokens >= 1000000) return `${(tokens / 1000000).toFixed(2)}M`;
    if (tokens >= 1000) return `${(tokens / 1000).toFixed(1)}K`;
    return String(tokens);
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">用量统计</h1>
            <p className="text-sm text-white/40 mt-1">Token 消耗与成本分析</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4 mb-6">
          <div className="flex bg-white/[0.04] rounded-lg p-0.5">
            {DAY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => { setSelectedDays(opt.value); setPage(1); }}
                className={`px-4 py-1.5 rounded-md text-xs font-medium transition-all ${
                  selectedDays === opt.value
                    ? 'bg-[#7C5CFF] text-white'
                    : 'text-white/40 hover:text-white/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <select
            value={selectedModel}
            onChange={(e) => { setSelectedModel(e.target.value); setPage(1); }}
            className="bg-white/[0.06] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/50"
          >
            <option value="">全部模型</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>

        {/* Stats cards */}
        {stats && (
          <div className="grid grid-cols-4 gap-4 mb-6">
            <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
              <p className="text-xs text-white/30 mb-1">总请求数</p>
              <p className="text-2xl font-bold text-white">{stats.total_requests}</p>
              <p className="text-xs text-white/20 mt-1">{stats.total_images} 张图片</p>
            </div>
            <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
              <p className="text-xs text-white/30 mb-1">总 Token 消耗</p>
              <p className="text-2xl font-bold text-[#69E7FF]">{formatTokens(stats.total_tokens)}</p>
              <p className="text-xs text-white/20 mt-1">输入 {formatTokens(stats.total_input_tokens)} / 输出 {formatTokens(stats.total_output_tokens)}</p>
            </div>
            <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
              <p className="text-xs text-white/30 mb-1">总成本</p>
              <p className="text-2xl font-bold text-[#62FAD3]">{formatCost(stats.total_cost)} 元</p>
              <p className="text-xs text-white/20 mt-1">输入 {formatCost(stats.total_input_cost)} / 输出 {formatCost(stats.total_output_cost)}</p>
            </div>
            <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
              <p className="text-xs text-white/30 mb-1">平均单次成本</p>
              <p className="text-2xl font-bold text-[#FFB020]">
                {stats.total_requests > 0 ? formatCost(stats.total_cost / stats.total_requests) : '0'} 元
              </p>
              <p className="text-xs text-white/20 mt-1">平均 {stats.total_requests > 0 ? formatTokens(Math.round(stats.total_tokens / stats.total_requests)) : 0} tokens/次</p>
            </div>
          </div>
        )}

        {/* Model breakdown */}
        {stats && Object.keys(stats.by_model).length > 0 && (
          <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5 mb-6">
            <h3 className="text-sm font-semibold text-white/60 mb-4">按模型分布</h3>
            <div className="space-y-3">
              {Object.entries(stats.by_model).map(([modelName, data]) => {
                const maxTokens = Math.max(...Object.values(stats.by_model).map((d) => d.tokens));
                const pct = maxTokens > 0 ? (data.tokens / maxTokens) * 100 : 0;
                return (
                  <div key={modelName}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-white/70">{modelName}</span>
                      <div className="flex items-center gap-4 text-xs text-white/40">
                        <span>{data.count} 次</span>
                        <span className="text-[#69E7FF]">{formatTokens(data.tokens)}</span>
                        <span className="text-[#62FAD3]">{formatCost(data.cost)} 元</span>
                      </div>
                    </div>
                    <div className="h-2 bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          background: 'linear-gradient(90deg, #7C5CFF, #69E7FF)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Records table */}
        <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white/60 mb-4">调用记录</h3>

          {loading ? (
            <div className="text-center py-10 text-white/30">加载中...</div>
          ) : records.length === 0 ? (
            <div className="text-center py-10 text-white/30">暂无调用记录</div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-white/30 border-b border-white/[0.06]">
                      <th className="text-left py-2.5 px-3">时间</th>
                      <th className="text-left py-2.5 px-3">模型</th>
                      <th className="text-right py-2.5 px-3">输入 Tokens</th>
                      <th className="text-right py-2.5 px-3">输出 Tokens</th>
                      <th className="text-right py-2.5 px-3">总 Tokens</th>
                      <th className="text-right py-2.5 px-3">成本</th>
                      <th className="text-center py-2.5 px-3">图片</th>
                      <th className="text-center py-2.5 px-3">输出模式</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((r) => (
                      <tr key={r.id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                        <td className="py-2.5 px-3 text-white/50 text-xs whitespace-nowrap">
                          {new Date(r.created_at).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="py-2.5 px-3 text-white/70 text-xs">{r.model_name}</td>
                        <td className="py-2.5 px-3 text-right text-white/50 text-xs">{r.input_tokens?.toLocaleString() || '-'}</td>
                        <td className="py-2.5 px-3 text-right text-white/50 text-xs">{r.output_tokens?.toLocaleString() || '-'}</td>
                        <td className="py-2.5 px-3 text-right text-[#69E7FF] text-xs font-medium">{r.total_tokens?.toLocaleString() || '-'}</td>
                        <td className="py-2.5 px-3 text-right text-[#62FAD3] text-xs font-medium">{formatCost(Number(r.total_cost) || 0)} 元</td>
                        <td className="py-2.5 px-3 text-center text-white/40 text-xs">{r.image_count || '-'}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                            r.output_mode === 'detect' ? 'bg-[#7C5CFF]/20 text-[#7C5CFF]' :
                            r.output_mode === 'segment' ? 'bg-[#69E7FF]/20 text-[#69E7FF]' :
                            'bg-[#62FAD3]/20 text-[#62FAD3]'
                          }`}>
                            {r.output_mode === 'detect' ? '检测' : r.output_mode === 'segment' ? '分割' : '检测+分割'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-4">
                  <button
                    onClick={() => setPage(Math.max(1, page - 1))}
                    disabled={page <= 1}
                    className="px-3 py-1.5 rounded-lg text-xs bg-white/[0.06] text-white/40 hover:text-white/60 disabled:opacity-30 transition-colors"
                  >
                    上一页
                  </button>
                  <span className="text-xs text-white/30">
                    {page} / {totalPages}
                  </span>
                  <button
                    onClick={() => setPage(Math.min(totalPages, page + 1))}
                    disabled={page >= totalPages}
                    className="px-3 py-1.5 rounded-lg text-xs bg-white/[0.06] text-white/40 hover:text-white/60 disabled:opacity-30 transition-colors"
                  >
                    下一页
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
