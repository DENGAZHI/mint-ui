"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { Upload, X, ScanSearch, Settings2, Play, FileImage, Video, ChevronDown } from "lucide-react";
import { detectApi } from "@/lib/api";

interface DetectionObject {
  category: string;
  label: string;
  confidence: number;
  bbox: { x: number; y: number; width: number; height: number };
  attributes?: string;
}

interface DetectionResult {
  scene_type: string;
  scene_description: string;
  objects: DetectionObject[];
  alerts: string[];
}

interface ImageResult {
  index: number;
  original_image: string;
  annotated_image?: string;
  result?: DetectionResult;
  error?: string;
}

const MODEL_OPTIONS = [
  { value: "multimodal", label: "多模态通用识别" },
  { value: "vehicle", label: "车辆检测 v2.1" },
  { value: "fire_smoke", label: "烟火识别 v1.3" },
  { value: "person", label: "人员检测 v3.0" },
];

const LABEL_CATEGORIES = ["车辆", "人员", "火焰", "烟雾", "垂钓行为", "倒伏", "病虫害"];

const PROTOCOL_OPTIONS = [
  { value: "rtsp", label: "RTSP" },
  { value: "hls", label: "HLS" },
  { value: "http-flv", label: "HTTP-FLV" },
  { value: "local", label: "本地文件" },
  { value: "gb28181", label: "国标 GB28181" },
];

const CATEGORY_COLORS: Record<string, string> = {
  车辆: "#7C5CFF",
  人员: "#69E7FF",
  火焰: "#FF6B6B",
  烟雾: "#FFD166",
  垂钓行为: "#06D6A0",
  倒伏: "#EF476F",
  病虫害: "#F78C6B",
  安全帽: "#83C5BE",
  车牌: "#FFDDD2",
};

type DetectMode = "image" | "video";

export default function UploadDetectPage() {
  const [mode, setMode] = useState<DetectMode>("image");
  const [files, setFiles] = useState<File[]>([]);
  const [selectedModel, setSelectedModel] = useState("multimodal");
  const [threshold, setThreshold] = useState(0.5);
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [outputFormat, setOutputFormat] = useState("both");
  const [detecting, setDetecting] = useState(false);
  const [results, setResults] = useState<ImageResult[]>([]);
  const [selectedResultIdx, setSelectedResultIdx] = useState(0);
  const [dragOver, setDragOver] = useState(false);

  // Video mode state
  const [protocol, setProtocol] = useState("rtsp");
  const [streamUrl, setStreamUrl] = useState("");
  const [gbSipServer, setGbSipServer] = useState("");
  const [gbSipPort, setGbSipPort] = useState("5060");
  const [gbDeviceId, setGbDeviceId] = useState("");
  const [gbChannelId, setGbChannelId] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = Array.from(e.dataTransfer.files).filter((f) =>
      f.type.startsWith("image/")
    );
    setFiles((prev) => [...prev, ...dropped].slice(0, 20));
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selected = Array.from(e.target.files).filter((f) =>
        f.type.startsWith("image/")
      );
      setFiles((prev) => [...prev, ...selected].slice(0, 20));
    }
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const toggleLabel = (label: string) => {
    setSelectedLabels((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    );
  };

  const startDetection = async () => {
    if (files.length === 0) return;
    setDetecting(true);
    setResults([]);
    try {
      const res = await detectApi.detect(files);
      if (res.success && res.data?.results) {
        setResults(res.data.results);
        setSelectedResultIdx(0);
      }
    } catch (err) {
      console.error("Detection failed:", err);
    } finally {
      setDetecting(false);
    }
  };

  // Draw annotated image on canvas
  useEffect(() => {
    if (!mounted || results.length === 0) return;
    const current = results[selectedResultIdx];
    if (!current?.result?.objects || !canvasRef.current) return;

    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current!;
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);

      current.result!.objects.forEach((obj) => {
        const x = obj.bbox.x * img.width;
        const y = obj.bbox.y * img.height;
        const w = obj.bbox.width * img.width;
        const h = obj.bbox.height * img.height;
        const color = CATEGORY_COLORS[obj.category] || "#7C5CFF";

        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);

        const labelText = `${obj.label} ${(obj.confidence * 100).toFixed(0)}%`;
        ctx.font = "bold 12px system-ui";
        const tw = ctx.measureText(labelText).width;
        ctx.fillStyle = color;
        ctx.fillRect(x, y - 18, tw + 8, 18);
        ctx.fillStyle = "#fff";
        ctx.fillText(labelText, x + 4, y - 5);
      });
    };
    img.src = current.original_image;
  }, [results, selectedResultIdx, mounted]);

  if (!mounted) return null;

  const currentResult = results[selectedResultIdx];

  return (
    <div className="space-y-5">
      {/* Mode Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--muted)] w-fit">
        <button
          onClick={() => setMode("image")}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            mode === "image" ? "bg-[var(--primary)] text-[var(--on-primary)]" : "text-[var(--muted-foreground)] hover:text-[var(--on-surface)]"
          }`}
        >
          <FileImage className="w-4 h-4" /> 图片检测
        </button>
        <button
          onClick={() => setMode("video")}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            mode === "video" ? "bg-[var(--primary)] text-[var(--on-primary)]" : "text-[var(--muted-foreground)] hover:text-[var(--on-surface)]"
          }`}
        >
          <Video className="w-4 h-4" /> 视频检测
        </button>
      </div>

      {mode === "image" ? (
        <div className="grid grid-cols-3 gap-5">
          {/* Left: Upload + Results */}
          <div className="col-span-2 space-y-4">
            {/* Upload Area */}
            <div
              className={`glass rounded-xl p-6 border-2 border-dashed transition-colors ${
                dragOver ? "border-[var(--primary)] bg-[var(--primary)]/5" : "border-[var(--outline-variant)]"
              }`}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
            >
              <input ref={fileInputRef} type="file" multiple accept="image/*" className="hidden" onChange={handleFileSelect} />
              <div className="flex flex-col items-center gap-3 py-6">
                <div className="w-12 h-12 rounded-full bg-[var(--muted)] flex items-center justify-center">
                  <Upload className="w-5 h-5 text-[var(--primary)]" />
                </div>
                <p className="text-sm text-[var(--muted-foreground)]">
                  拖拽文件到此处或{" "}
                  <button onClick={() => fileInputRef.current?.click()} className="text-[var(--primary)] hover:underline">
                    点击上传
                  </button>
                </p>
                <p className="text-xs text-[var(--muted-foreground)]/60">
                  支持 JPEG、PNG、BMP、TIFF 格式，单文件最大 500MB，最多 20 张
                </p>
              </div>
            </div>

            {/* Uploaded Files Preview */}
            {files.length > 0 && (
              <div className="glass rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold">已上传 ({files.length}/20)</h3>
                  <button onClick={() => setFiles([])} className="text-xs text-[var(--error)] hover:underline">清空</button>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {files.map((file, idx) => (
                    <div key={idx} className="relative flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden bg-[var(--muted)] group">
                      <img
                        src={URL.createObjectURL(file)}
                        alt={file.name}
                        className="w-full h-full object-cover"
                      />
                      <button
                        onClick={() => removeFile(idx)}
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[var(--error)] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-2.5 h-2.5 text-white" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Detection Results */}
            {results.length > 0 && (
              <div className="space-y-4">
                {/* Image Tabs */}
                {results.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto">
                    {results.map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => setSelectedResultIdx(idx)}
                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                          idx === selectedResultIdx
                            ? "bg-[var(--primary)] text-[var(--on-primary)]"
                            : "bg-[var(--muted)] text-[var(--muted-foreground)]"
                        }`}
                      >
                        图片 {idx + 1}
                      </button>
                    ))}
                  </div>
                )}

                {currentResult && (
                  <div className="grid grid-cols-2 gap-4">
                    {/* Annotated Image */}
                    <div className="glass rounded-xl p-4">
                      <h4 className="text-sm font-semibold mb-3">检测结果</h4>
                      <div className="relative rounded-lg overflow-hidden bg-[var(--muted)]">
                        <canvas ref={canvasRef} className="w-full h-auto" />
                      </div>
                      {/* Category Legend */}
                      {currentResult.result?.objects && (
                        <div className="flex flex-wrap gap-3 mt-3">
                          {Object.entries(
                            currentResult.result.objects.reduce<Record<string, number>>((acc, obj) => {
                              acc[obj.category] = (acc[obj.category] || 0) + 1;
                              return acc;
                            }, {})
                          ).map(([cat, count]) => (
                            <div key={cat} className="flex items-center gap-1.5 text-xs">
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: CATEGORY_COLORS[cat] || "#7C5CFF" }}
                              />
                              <span>{cat}</span>
                              <span className="text-[var(--muted-foreground)]">({count})</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Structured Results */}
                    <div className="glass rounded-xl p-4">
                      <h4 className="text-sm font-semibold mb-3">结构化结果</h4>
                      {currentResult.result ? (
                        <div className="space-y-4">
                          {/* Scene Info */}
                          <div className="p-3 rounded-lg bg-[var(--muted)]">
                            <div className="flex items-center gap-2 mb-1">
                              <ScanSearch className="w-4 h-4 text-[var(--primary)]" />
                              <span className="text-sm font-medium">{currentResult.result.scene_type}</span>
                            </div>
                            <p className="text-xs text-[var(--muted-foreground)]">{currentResult.result.scene_description}</p>
                          </div>

                          {/* Alerts */}
                          {currentResult.result.alerts.length > 0 && (
                            <div className="p-3 rounded-lg border border-[var(--error)]/30 bg-[var(--error)]/5">
                              <p className="text-xs font-medium text-[var(--error)] mb-1">告警信息</p>
                              {currentResult.result.alerts.map((alert, i) => (
                                <p key={i} className="text-xs text-[var(--error)]/80">{alert}</p>
                              ))}
                            </div>
                          )}

                          {/* Objects Table */}
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="text-[var(--muted-foreground)] border-b border-[var(--outline-variant)]">
                                  <th className="pb-2 text-left">类别</th>
                                  <th className="pb-2 text-left">标签</th>
                                  <th className="pb-2 text-left">置信度</th>
                                  <th className="pb-2 text-left">属性</th>
                                </tr>
                              </thead>
                              <tbody>
                                {currentResult.result.objects.map((obj, i) => (
                                  <tr key={i} className="border-b border-[var(--outline-variant)]/50">
                                    <td className="py-2">
                                      <span className="flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: CATEGORY_COLORS[obj.category] || "#7C5CFF" }} />
                                        {obj.category}
                                      </span>
                                    </td>
                                    <td className="py-2">{obj.label}</td>
                                    <td className="py-2">
                                      <span className={`font-medium ${(obj.confidence * 100) >= 70 ? "text-[var(--success)]" : "text-[var(--warning)]"}`}>
                                        {(obj.confidence * 100).toFixed(1)}%
                                      </span>
                                    </td>
                                    <td className="py-2 text-[var(--muted-foreground)]">{obj.attributes || "-"}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center h-32 text-[var(--muted-foreground)] text-sm">
                          {currentResult.error || "无识别结果"}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Config Panel */}
          <div className="space-y-4">
            <div className="glass rounded-xl p-5 space-y-5">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-[var(--primary)]" />
                检测参数
              </h3>

              {/* Model Selection */}
              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1.5 block">检测模型</label>
                <div className="relative">
                  <select
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm appearance-none focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                  >
                    {MODEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-2.5 w-4 h-4 text-[var(--muted-foreground)] pointer-events-none" />
                </div>
              </div>

              {/* Threshold */}
              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1.5 block">
                  检测阈值: {threshold.toFixed(2)}
                </label>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={threshold}
                  onChange={(e) => setThreshold(parseFloat(e.target.value))}
                  className="w-full accent-[var(--primary)]"
                />
                <div className="flex justify-between text-xs text-[var(--muted-foreground)]/60">
                  <span>宽松</span><span>严格</span>
                </div>
              </div>

              {/* Label Categories */}
              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1.5 block">标签类别（不选则全部）</label>
                <div className="flex flex-wrap gap-1.5">
                  {LABEL_CATEGORIES.map((label) => (
                    <button
                      key={label}
                      onClick={() => toggleLabel(label)}
                      className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                        selectedLabels.includes(label)
                          ? "bg-[var(--primary)] text-[var(--on-primary)]"
                          : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:bg-[var(--surface-container-high)]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Output Format */}
              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1.5 block">输出格式</label>
                <div className="flex gap-2">
                  {[
                    { value: "json", label: "JSON" },
                    { value: "image", label: "图像标注" },
                    { value: "both", label: "两者" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setOutputFormat(opt.value)}
                      className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        outputFormat === opt.value
                          ? "bg-[var(--primary)] text-[var(--on-primary)]"
                          : "bg-[var(--muted)] text-[var(--muted-foreground)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Start Button */}
              <button
                onClick={startDetection}
                disabled={files.length === 0 || detecting}
                className={`w-full py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
                  files.length === 0 || detecting
                    ? "bg-[var(--muted)] text-[var(--muted-foreground)] cursor-not-allowed"
                    : "bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-[var(--on-primary)] hover:opacity-90"
                }`}
              >
                {detecting ? (
                  <><span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> 检测中...</>
                ) : (
                  <><Play className="w-4 h-4" /> 开始检测</>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Video Detection Mode */
        <div className="grid grid-cols-3 gap-5">
          <div className="col-span-2 space-y-4">
            {/* Protocol Selection */}
            <div className="glass rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Video className="w-4 h-4 text-[var(--primary)]" />
                视频流接入
              </h3>

              <div className="flex gap-2">
                {PROTOCOL_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setProtocol(opt.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      protocol === opt.value
                        ? "bg-[var(--primary)] text-[var(--on-primary)]"
                        : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:bg-[var(--surface-container-high)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Dynamic form based on protocol */}
              {protocol === "gb28181" ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-[var(--muted-foreground)] mb-1 block">SIP 服务器地址</label>
                    <input
                      value={gbSipServer}
                      onChange={(e) => setGbSipServer(e.target.value)}
                      placeholder="如 192.168.1.100"
                      className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[var(--muted-foreground)] mb-1 block">SIP 端口</label>
                    <input
                      value={gbSipPort}
                      onChange={(e) => setGbSipPort(e.target.value)}
                      placeholder="5060"
                      className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[var(--muted-foreground)] mb-1 block">设备 ID</label>
                    <input
                      value={gbDeviceId}
                      onChange={(e) => setGbDeviceId(e.target.value)}
                      placeholder="如 34020000001320000001"
                      className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[var(--muted-foreground)] mb-1 block">通道 ID</label>
                    <input
                      value={gbChannelId}
                      onChange={(e) => setGbChannelId(e.target.value)}
                      placeholder="如 01"
                      className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                    />
                  </div>
                  <div className="col-span-2 p-3 rounded-lg bg-[var(--accent)]/5 border border-[var(--accent)]/20 text-xs text-[var(--accent)]">
                    国标模拟模式：将模拟 SIP 注册和 INVITE 流程，生成模拟 RTSP 地址进行检测
                  </div>
                </div>
              ) : protocol === "local" ? (
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] mb-1 block">选择视频文件</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="file"
                      accept="video/*"
                      className="text-sm file:mr-3 file:py-1.5 file:px-4 file:rounded-lg file:border-0 file:bg-[var(--primary)] file:text-[var(--on-primary)] file:text-xs file:font-medium"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="text-xs text-[var(--muted-foreground)] mb-1 block">流地址</label>
                  <input
                    value={streamUrl}
                    onChange={(e) => setStreamUrl(e.target.value)}
                    placeholder={
                      protocol === "rtsp" ? "rtsp://example.com/stream" :
                      protocol === "hls" ? "http://example.com/live/index.m3u8" :
                      "http://example.com/live/stream.flv"
                    }
                    className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                  />
                </div>
              )}

              {/* Frame Interval */}
              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1.5 block">抽帧频率</label>
                <div className="flex gap-2">
                  {[
                    { value: 1, label: "每秒1帧" },
                    { value: 5, label: "每5帧1帧" },
                    { value: 10, label: "每10帧1帧" },
                    { value: 30, label: "每30帧1帧" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      className="px-3 py-1.5 rounded-lg text-xs bg-[var(--muted)] text-[var(--muted-foreground)] hover:bg-[var(--surface-container-high)] transition-colors"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Video Preview */}
            <div className="glass rounded-xl p-5">
              <h3 className="text-sm font-semibold mb-3">视频预览</h3>
              <div className="aspect-video rounded-lg bg-[var(--muted)] flex items-center justify-center">
                <div className="text-center">
                  <Video className="w-10 h-10 text-[var(--muted-foreground)]/40 mx-auto mb-2" />
                  <p className="text-sm text-[var(--muted-foreground)]/60">启动任务后显示实时画面</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Config */}
          <div className="glass rounded-xl p-5 space-y-5">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-[var(--primary)]" />
              检测参数
            </h3>
            {/* Same config as image mode */}
            <div>
              <label className="text-xs text-[var(--muted-foreground)] mb-1.5 block">检测模型</label>
              <div className="relative">
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm appearance-none focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                >
                  {MODEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-2.5 w-4 h-4 text-[var(--muted-foreground)] pointer-events-none" />
              </div>
            </div>
            <div>
              <label className="text-xs text-[var(--muted-foreground)] mb-1.5 block">
                检测阈值: {threshold.toFixed(2)}
              </label>
              <input
                type="range"
                min={0} max={1} step={0.05}
                value={threshold}
                onChange={(e) => setThreshold(parseFloat(e.target.value))}
                className="w-full accent-[var(--primary)]"
              />
            </div>
            <button className="w-full py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-2 bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-[var(--on-primary)] hover:opacity-90">
              <Play className="w-4 h-4" /> 启动任务
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
