"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, PieChart, Download, TrendingUp, TrendingDown, Minus, RefreshCw } from "lucide-react";

const TIME_RANGES = ["今日", "本周", "本月", "自定义"];

const CATEGORY_STATS = [
  { name: "车辆", count: 5847, confidence: 0.92, trend: "up", color: "#7C5CFF" },
  { name: "人员", count: 3612, confidence: 0.89, trend: "up", color: "#69E7FF" },
  { name: "火焰", count: 1203, confidence: 0.95, trend: "down", color: "#FF6B6B" },
  { name: "烟雾", count: 856, confidence: 0.87, trend: "up", color: "#FFD166" },
  { name: "垂钓行为", count: 432, confidence: 0.83, trend: "up", color: "#06D6A0" },
  { name: "倒伏", count: 198, confidence: 0.79, trend: "flat", color: "#EF476F" },
  { name: "病虫害", count: 156, confidence: 0.81, trend: "down", color: "#F78C6B" },
  { name: "车牌", count: 1217, confidence: 0.94, trend: "up", color: "#FFDDD2" },
];

const DAILY_DATA = [
  { day: "1/9", value: 1680 },
  { day: "1/10", value: 1950 },
  { day: "1/11", value: 1420 },
  { day: "1/12", value: 2100 },
  { day: "1/13", value: 1850 },
  { day: "1/14", value: 1960 },
  { day: "1/15", value: 1887 },
];

export default function DataCenterPage() {
  const [mounted, setMounted] = useState(false);
  const [timeRange, setTimeRange] = useState("本周");
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const maxDaily = Math.max(...DAILY_DATA.map((d) => d.value));

  return (
    <div className="space-y-5">
      {/* Time Range */}
      <div className="flex items-center gap-2">
        {TIME_RANGES.map((range) => (
          <button
            key={range}
            onClick={() => setTimeRange(range)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              timeRange === range
                ? "bg-[var(--primary)] text-[var(--on-primary)]"
                : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:bg-[var(--surface-container-high)]"
            }`}
          >
            {range}
          </button>
        ))}
      </div>

      {/* Core Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "检测总量", value: "12,847", change: "+12.5%", up: true },
          { label: "检测目标数", value: "34,521", change: "+8.3%", up: true },
          { label: "平均置信度", value: "0.87", change: "-2.1%", up: false },
          { label: "告警次数", value: "156", change: "+5.7%", up: true },
        ].map((stat) => (
          <div key={stat.label} className="glass rounded-xl p-4">
            <p className="text-xs text-[var(--muted-foreground)]">{stat.label}</p>
            <p className="text-2xl font-bold mt-1">{stat.value}</p>
            <span className={`inline-flex items-center gap-0.5 text-xs mt-1 ${stat.up ? "text-[var(--success)]" : "text-[var(--error)]"}`}>
              {stat.up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {stat.change}
            </span>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-2 gap-4">
        {/* Bar Chart */}
        <div className="glass rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[var(--primary)]" /> 检测量趋势
            </h3>
            <button className="p-1 rounded hover:bg-[var(--muted)]">
              <RefreshCw className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
            </button>
          </div>
          <div className="flex items-end gap-3 h-40">
            {DAILY_DATA.map((d) => (
              <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
                <div
                  className="w-full rounded-t-md bg-gradient-to-t from-[var(--primary)] to-[var(--accent)] transition-all hover:opacity-80"
                  style={{ height: `${(d.value / maxDaily) * 100}%` }}
                  title={`${d.value}`}
                />
                <span className="text-xs text-[var(--muted-foreground)]">{d.day}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Pie Chart */}
        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold flex items-center gap-2 mb-4">
            <PieChart className="w-4 h-4 text-[var(--primary)]" /> 目标类别分布
          </h3>
          <div className="flex items-center gap-6">
            <div
              className="w-32 h-32 rounded-full flex-shrink-0"
              style={{
                background: `conic-gradient(#7C5CFF 0% 45%, #69E7FF 45% 73%, #FF6B6B 73% 85%, #FFD166 85% 93%, #888 93% 100%)`,
              }}
            >
              <div className="w-full h-full rounded-full flex items-center justify-center bg-[var(--surface-container-lowest)]" style={{ width: "60%", height: "60%", margin: "20%" }}>
                <div className="text-center">
                  <p className="text-lg font-bold">3,521</p>
                  <p className="text-xs text-[var(--muted-foreground)]">总目标</p>
                </div>
              </div>
            </div>
            <div className="space-y-2 text-xs flex-1">
              {[
                { name: "车辆", pct: 45, color: "#7C5CFF" },
                { name: "人员", pct: 28, color: "#69E7FF" },
                { name: "火焰", pct: 12, color: "#FF6B6B" },
                { name: "烟雾", pct: 8, color: "#FFD166" },
                { name: "其他", pct: 7, color: "#888" },
              ].map((item) => (
                <div key={item.name} className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                    {item.name}
                  </span>
                  <span className="text-[var(--muted-foreground)]">{item.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Category Table */}
      <div className="glass rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--outline-variant)]">
          <h3 className="text-sm font-semibold">标签类别统计</h3>
          <button className="p-1 rounded hover:bg-[var(--muted)]">
            <RefreshCw className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
          </button>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[var(--muted-foreground)] text-xs border-b border-[var(--outline-variant)]">
              <th className="py-3 px-5 text-left">类别</th>
              <th className="py-3 px-5 text-left">检测次数</th>
              <th className="py-3 px-5 text-left">平均置信度</th>
              <th className="py-3 px-5 text-left">趋势</th>
            </tr>
          </thead>
          <tbody>
            {CATEGORY_STATS.map((cat) => (
              <tr key={cat.name} className="border-b border-[var(--outline-variant)]/50 hover:bg-[var(--muted)]/30 transition-colors">
                <td className="py-3 px-5">
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                    {cat.name}
                  </span>
                </td>
                <td className="py-3 px-5">{cat.count.toLocaleString()}</td>
                <td className="py-3 px-5">
                  <div className="flex items-center gap-2">
                    <div className="w-20 h-1.5 rounded-full bg-[var(--muted)]">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${cat.confidence * 100}%`, backgroundColor: cat.color }}
                      />
                    </div>
                    <span className="text-xs">{(cat.confidence * 100).toFixed(0)}%</span>
                  </div>
                </td>
                <td className="py-3 px-5">
                  {cat.trend === "up" && <TrendingUp className="w-4 h-4 text-[var(--success)]" />}
                  {cat.trend === "down" && <TrendingDown className="w-4 h-4 text-[var(--error)]" />}
                  {cat.trend === "flat" && <Minus className="w-4 h-4 text-[var(--muted-foreground)]" />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Export */}
      <div className="flex items-center gap-3">
        <button className="px-4 py-2 rounded-lg text-sm bg-[var(--muted)] text-[var(--on-surface)] hover:bg-[var(--surface-container-high)] flex items-center gap-1.5 transition-colors">
          <Download className="w-4 h-4" /> 导出 JSON 报告
        </button>
        <button className="px-4 py-2 rounded-lg text-sm bg-[var(--muted)] text-[var(--on-surface)] hover:bg-[var(--surface-container-high)] flex items-center gap-1.5 transition-colors">
          <Download className="w-4 h-4" /> 导出 CSV 数据
        </button>
        <button className="px-4 py-2 rounded-lg text-sm bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-[var(--on-primary)] flex items-center gap-1.5 hover:opacity-90">
          <Download className="w-4 h-4" /> 导出可视化报告
        </button>
      </div>
    </div>
  );
}
