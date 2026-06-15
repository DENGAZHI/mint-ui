"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Video,
  Play,
  Square,
  Loader2,
  AlertCircle,
  Wifi,
  WifiOff,
  RefreshCw,
  Radio,
} from "lucide-react";
import { videoApi, initData } from "@/lib/api";
import { VideoStreamWebSocket } from "@/lib/ws-client";

const PROTOCOL_OPTIONS = [
  { value: "rtsp", label: "RTSP", placeholder: "rtsp://example.com/stream" },
  { value: "hls", label: "HLS (m3u8)", placeholder: "http://example.com/stream.m3u8" },
  { value: "http-flv", label: "HTTP-FLV", placeholder: "http://example.com/stream.flv" },
  { value: "local", label: "本地文件", placeholder: "/path/to/video.mp4" },
  { value: "gb28181", label: "国标 GB/T 28181", placeholder: "" },
];

interface DetectionFrame {
  frame_index: number;
  timestamp: string;
  bboxes: Array<{
    label: string;
    bbox: [number, number, number, number];
    confidence: number;
    algorithm_name: string;
  }>;
  detection_results: Record<string, unknown>;
  annotated_frame?: string;
}

const ALGO_COLORS: Record<string, string> = {
  vehicle_detect: "#3B82F6",
  smoke_fire: "#EF4444",
  plate_recog: "#10B981",
  type_classify: "#F59E0B",
  llm_fallback: "#8B5CF6",
};

export default function VideoStreamPage() {
  const [protocol, setProtocol] = useState("rtsp");
  const [streamUrl, setStreamUrl] = useState("");
  const [frameInterval, setFrameInterval] = useState(1);
  const [dagName, setDagName] = useState("交通监控链路");

  // 国标参数
  const [gbParams, setGbParams] = useState({
    sip_server: "127.0.0.1",
    sip_port: 5060,
    device_id: "123456",
    channel_id: "01",
    username: "",
    password: "",
  });

  const [taskId, setTaskId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [wsStatus, setWsStatus] = useState<"disconnected" | "connected" | "reconnecting">("disconnected");
  const [currentFrame, setCurrentFrame] = useState<DetectionFrame | null>(null);
  const [frameHistory, setFrameHistory] = useState<DetectionFrame[]>([]);
  const [gbSimLog, setGbSimLog] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const wsRef = useRef<VideoStreamWebSocket | null>(null);
  const frameImgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    initData().catch(() => {});
  }, []);

  const handleStart = async () => {
    setStarting(true);
    setError(null);
    setGbSimLog(null);

    try {
      const payload: Record<string, unknown> = {
        protocol_type: protocol,
        frame_interval: frameInterval,
        dag_name: dagName,
      };

      if (protocol === "gb28181") {
        payload.gb_params = gbParams;
      } else {
        if (!streamUrl.trim()) {
          setError("请输入流地址");
          setStarting(false);
          return;
        }
        payload.stream_url = streamUrl;
      }

      const data = await videoApi.start(payload);
      const tid = (data as Record<string, unknown>).task_id as string;
      setTaskId(tid);
      setIsRunning(true);

      if ((data as Record<string, unknown>).gb_sim_log) {
        setGbSimLog((data as Record<string, unknown>).gb_sim_log as string[]);
      }

      // 连接 WebSocket
      const ws = new VideoStreamWebSocket(
        tid,
        (msg) => {
          const frame = msg as DetectionFrame;
          setCurrentFrame(frame);
          setFrameHistory((prev) => [...prev.slice(-99), frame]);
        },
        (status) => {
          setWsStatus(status);
        }
      );
      wsRef.current = ws;
      ws.connect();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "启动视频流失败";
      setError(msg);
    } finally {
      setStarting(false);
    }
  };

  const handleStop = async () => {
    if (!taskId) return;
    try {
      await videoApi.stop(taskId);
    } catch (err) {
      console.error("停止任务失败:", err);
    }
    wsRef.current?.disconnect();
    wsRef.current = null;
    setIsRunning(false);
    setWsStatus("disconnected");
  };

  // 清理
  useEffect(() => {
    return () => {
      wsRef.current?.disconnect();
    };
  }, []);

  const currentProtocolOption = PROTOCOL_OPTIONS.find((p) => p.value === protocol);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[var(--foreground)]">视频流接入</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">
          支持 RTSP、HLS、HTTP-FLV、本地文件及国标 GB/T 28181 协议
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* 左侧：控制面板 */}
        <div className="lg:col-span-2 space-y-4">
          {/* 协议选择 */}
          <div className="bg-white rounded-xl border border-[var(--border)] p-4">
            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-2">协议类型</label>
            <select
              value={protocol}
              onChange={(e) => {
                setProtocol(e.target.value);
                setError(null);
              }}
              disabled={isRunning}
              className="w-full px-3 py-2 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 focus:border-[var(--primary)] disabled:opacity-50"
            >
              {PROTOCOL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* 流地址 / 国标参数 */}
          {protocol === "gb28181" ? (
            <div className="bg-white rounded-xl border border-[var(--border)] p-4 space-y-3">
              <div className="flex items-center gap-2 mb-1">
                <Radio className="w-4 h-4 text-[var(--warning)]" />
                <span className="text-xs font-medium text-[var(--warning)]">国标模拟模式</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[var(--muted-foreground)] mb-1">SIP 服务器</label>
                  <input
                    type="text"
                    value={gbParams.sip_server}
                    onChange={(e) => setGbParams((p) => ({ ...p, sip_server: e.target.value }))}
                    disabled={isRunning}
                    className="w-full px-3 py-1.5 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 disabled:opacity-50"
                    placeholder="127.0.0.1"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--muted-foreground)] mb-1">SIP 端口</label>
                  <input
                    type="number"
                    value={gbParams.sip_port}
                    onChange={(e) => setGbParams((p) => ({ ...p, sip_port: parseInt(e.target.value) || 5060 }))}
                    disabled={isRunning}
                    className="w-full px-3 py-1.5 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--muted-foreground)] mb-1">设备 ID</label>
                  <input
                    type="text"
                    value={gbParams.device_id}
                    onChange={(e) => setGbParams((p) => ({ ...p, device_id: e.target.value }))}
                    disabled={isRunning}
                    className="w-full px-3 py-1.5 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 disabled:opacity-50"
                    placeholder="123456"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--muted-foreground)] mb-1">通道 ID</label>
                  <input
                    type="text"
                    value={gbParams.channel_id}
                    onChange={(e) => setGbParams((p) => ({ ...p, channel_id: e.target.value }))}
                    disabled={isRunning}
                    className="w-full px-3 py-1.5 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 disabled:opacity-50"
                    placeholder="01"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--muted-foreground)] mb-1">用户名（可选）</label>
                  <input
                    type="text"
                    value={gbParams.username}
                    onChange={(e) => setGbParams((p) => ({ ...p, username: e.target.value }))}
                    disabled={isRunning}
                    className="w-full px-3 py-1.5 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--muted-foreground)] mb-1">密码（可选）</label>
                  <input
                    type="password"
                    value={gbParams.password}
                    onChange={(e) => setGbParams((p) => ({ ...p, password: e.target.value }))}
                    disabled={isRunning}
                    className="w-full px-3 py-1.5 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 disabled:opacity-50"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-[var(--border)] p-4">
              <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-2">
                流地址 / 文件路径
              </label>
              <input
                type="text"
                value={streamUrl}
                onChange={(e) => setStreamUrl(e.target.value)}
                disabled={isRunning}
                className="w-full px-3 py-2 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 focus:border-[var(--primary)] disabled:opacity-50"
                placeholder={currentProtocolOption?.placeholder}
              />
            </div>
          )}

          {/* 检测链路 & 抽帧 */}
          <div className="bg-white rounded-xl border border-[var(--border)] p-4 space-y-3">
            <div>
              <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-2">检测链路</label>
              <select
                value={dagName}
                onChange={(e) => setDagName(e.target.value)}
                disabled={isRunning}
                className="w-full px-3 py-2 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 disabled:opacity-50"
              >
                <option value="交通监控链路">交通监控链路</option>
                <option value="烟火检测链路">烟火检测链路</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-2">
                抽帧频率（秒/帧）
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={frameInterval}
                  onChange={(e) => setFrameInterval(parseInt(e.target.value))}
                  disabled={isRunning}
                  className="flex-1 accent-[var(--primary)]"
                />
                <span className="text-sm font-mono text-[var(--foreground)] w-8 text-center">
                  {frameInterval}s
                </span>
              </div>
            </div>
          </div>

          {/* 操作按钮 */}
          <div className="flex gap-3">
            {!isRunning ? (
              <button
                onClick={handleStart}
                disabled={starting}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--primary)] text-white text-sm font-medium hover:bg-[#2563EB] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {starting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    启动中...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    启动任务
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={handleStop}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--destructive)] text-white text-sm font-medium hover:bg-red-600 transition-colors"
              >
                <Square className="w-4 h-4" />
                停止任务
              </button>
            )}
          </div>

          {/* WebSocket 状态 */}
          {isRunning && (
            <div className="bg-white rounded-xl border border-[var(--border)] p-4">
              <div className="flex items-center gap-2">
                {wsStatus === "connected" ? (
                  <>
                    <div className="w-2.5 h-2.5 rounded-full bg-[var(--success)] status-pulse" />
                    <Wifi className="w-4 h-4 text-[var(--success)]" />
                    <span className="text-sm text-[var(--success)] font-medium">已连接</span>
                  </>
                ) : wsStatus === "reconnecting" ? (
                  <>
                    <div className="w-2.5 h-2.5 rounded-full bg-[var(--warning)] status-pulse" />
                    <RefreshCw className="w-4 h-4 text-[var(--warning)] animate-spin" />
                    <span className="text-sm text-[var(--warning)] font-medium">重连中...</span>
                  </>
                ) : (
                  <>
                    <div className="w-2.5 h-2.5 rounded-full bg-gray-400" />
                    <WifiOff className="w-4 h-4 text-gray-400" />
                    <span className="text-sm text-gray-400 font-medium">未连接</span>
                  </>
                )}
                {taskId && (
                  <span className="text-xs text-[var(--muted-foreground)] font-mono ml-auto">
                    {taskId.slice(0, 8)}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* 国标模拟日志 */}
          {gbSimLog && (
            <div className="bg-amber-50 rounded-xl border border-amber-200 p-4">
              <div className="flex items-center gap-2 mb-2">
                <Radio className="w-4 h-4 text-amber-600" />
                <span className="text-xs font-medium text-amber-700">国标模拟信令日志</span>
              </div>
              <div className="space-y-1">
                {gbSimLog.map((log, i) => (
                  <p key={i} className="text-xs text-amber-800 font-mono">{log}</p>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[var(--destructive)] mt-0.5 shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}
        </div>

        {/* 右侧：实时画面 */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white rounded-xl border border-[var(--border)] p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[var(--muted-foreground)]">
                实时检测画面
              </span>
              {currentFrame && (
                <span className="text-xs text-[var(--muted-foreground)] font-mono">
                  Frame #{currentFrame.frame_index} | {new Date(currentFrame.timestamp).toLocaleTimeString("zh-CN")}
                </span>
              )}
            </div>

            <div className="relative rounded-lg overflow-hidden bg-gray-900 flex items-center justify-center min-h-[400px]">
              {isRunning && currentFrame?.annotated_frame ? (
                <img
                  ref={frameImgRef}
                  src={currentFrame.annotated_frame}
                  alt="检测画面"
                  className="max-w-full max-h-[500px] object-contain"
                />
              ) : isRunning ? (
                <div className="text-center text-gray-400">
                  <Loader2 className="w-8 h-8 mx-auto mb-2 animate-spin" />
                  <p className="text-sm">等待检测帧...</p>
                </div>
              ) : (
                <div className="text-center text-gray-500">
                  <Video className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">启动视频流任务后，实时画面将在此展示</p>
                </div>
              )}
            </div>
          </div>

          {/* 检测结果列表 */}
          {frameHistory.length > 0 && (
            <div className="bg-white rounded-xl border border-[var(--border)] p-4">
              <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3">
                最近检测结果（{frameHistory.length} 条）
              </h3>
              <div className="max-h-[300px] overflow-y-auto space-y-2">
                {frameHistory.slice().reverse().map((frame, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-[var(--muted)] hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-mono text-[var(--foreground)]">
                        Frame #{frame.frame_index}
                      </span>
                      <span className="text-xs text-[var(--muted-foreground)]">
                        {new Date(frame.timestamp).toLocaleTimeString("zh-CN")}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {frame.bboxes.map((bbox, bi) => (
                        <span
                          key={bi}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium"
                          style={{
                            backgroundColor: (ALGO_COLORS[bbox.algorithm_name] || "#6B7280") + "20",
                            color: ALGO_COLORS[bbox.algorithm_name] || "#6B7280",
                          }}
                        >
                          {bbox.label} {(bbox.confidence * 100).toFixed(0)}%
                        </span>
                      ))}
                      {frame.bboxes.length === 0 && (
                        <span className="text-xs text-[var(--muted-foreground)]">无检测结果</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
