"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { Upload, X, ScanSearch, Settings2, Play, FileImage, Video, ChevronDown, Tag, MapPin, ArrowRight, ImageIcon } from "lucide-react";
import { detectApi } from "@/lib/api";

interface LabelItem {
  id: string;
  name: string;
  description: string;
  category: string;
  color: string;
  is_enabled: boolean;
}

interface SceneItem {
  id: string;
  name: string;
  description: string;
  category: string;
  labels: LabelItem[];
}

interface DetectionObject {
  label: string;
  category?: string;
  confidence: number;
  bbox?: { x: number; y: number; width: number; height: number };
  attributes?: string;
  color?: string;
}

export interface ImageResult {
  index: number;
  original_image: string;
  scene_type?: string;
  scene_description?: string;
  objects?: DetectionObject[];
  alerts?: string[];
  error?: string;
}

const PROTOCOL_OPTIONS = [
  { value: "rtsp", label: "RTSP" },
  { value: "hls", label: "HLS" },
  { value: "http-flv", label: "HTTP-FLV" },
  { value: "local", label: "本地文件" },
  { value: "gb28181", label: "国标 GB28181" },
];

export default function UploadDetectPage() {
  const [mode, setMode] = useState<"image" | "video">("image");
  const [files, setFiles] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [results, setResults] = useState<ImageResult[]>([]);
  const [selectedResultIdx, setSelectedResultIdx] = useState(0);
  const [mounted, setMounted] = useState(false);
  const annotatedCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [taskId, setTaskId] = useState<string | null>(null);

  // Config
  const [threshold, setThreshold] = useState(0.5);
  const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);
  const [selectedSceneId, setSelectedSceneId] = useState<string>("");
  const [outputFormat, setOutputFormat] = useState("both");

  // Dynamic data from API
  const [labels, setLabels] = useState<LabelItem[]>([]);
  const [scenes, setScenes] = useState<SceneItem[]>([]);

  // Video mode
  const [protocol, setProtocol] = useState("rtsp");
  const [streamUrl, setStreamUrl] = useState("");
  const [gbSipServer, setGbSipServer] = useState("");
  const [gbSipPort, setGbSipPort] = useState("5060");
  const [gbDeviceId, setGbDeviceId] = useState("");
  const [gbChannelId, setGbChannelId] = useState("");

  // Load labels and scenes from API
  useEffect(() => {
    setMounted(true);
    const loadData = async () => {
      try {
        const [labelsRes, scenesRes] = await Promise.all([
          fetch("/api/labels?enabled=true"),
          fetch("/api/scenes?with_labels=true"),
        ]);
        const labelsJson = await labelsRes.json();
        const scenesJson = await scenesRes.json();
        if (labelsJson.success) setLabels(labelsJson.data || []);
        if (scenesJson.success) setScenes(scenesJson.data || []);
      } catch (err) {
        console.error("Failed to load labels/scenes:", err);
      }
    };
    loadData();
  }, []);

  // Toggle label selection
  const toggleLabel = (id: string) => {
    setSelectedLabelIds((prev) =>
      prev.includes(id) ? prev.filter((l) => l !== id) : [...prev, id]
    );
  };

  // When scene is selected, auto-select its labels
  const handleSceneChange = (sceneId: string) => {
    setSelectedSceneId(sceneId);
    if (sceneId) {
      const scene = scenes.find((s) => s.id === sceneId);
      if (scene && scene.labels) {
        setSelectedLabelIds(scene.labels.map((l: LabelItem) => l.id));
      }
    } else {
      setSelectedLabelIds([]);
    }
  };

  // Get color for a label name
  const getLabelColor = (labelName: string): string => {
    const found = labels.find((l) => l.name === labelName);
    return found?.color || "#7C5CFF";
  };

  const addFiles = useCallback((newFiles: FileList | File[]) => {
    const arr = Array.from(newFiles).filter((f) => f.type.startsWith("image/"));
    setFiles((prev) => [...prev, ...arr].slice(0, 20));
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
    },
    [addFiles]
  );

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) addFiles(e.target.files);
  };

  const removeFile = (idx: number) => setFiles((prev) => prev.filter((_, i) => i !== idx));

  // Start image detection
  const startDetection = async () => {
    if (files.length === 0) return;
    setDetecting(true);
    setResults([]);
    setSelectedResultIdx(0);
    setTaskId(null);

    try {
      // Build label names from selected label IDs
      const labelNames = selectedLabelIds
        .map((id) => labels.find((l) => l.id === id)?.name)
        .filter(Boolean) as string[];

      const res = await detectApi.detect(files, {
        scene_id: selectedSceneId || undefined,
        label_names: labelNames.length > 0 ? labelNames : undefined,
        threshold,
      });
      if (res?.results?.length) {
        setResults(res.results);
        setTaskId(res.task_id || null);
      } else if (res?.results) {
        setResults(res.results);
        setTaskId(res.task_id || null);
      } else {
        setResults(
          files.map((_, i) => ({
            index: i,
            original_image: "",
            error: "检测失败，请重试",
          }))
        );
      }
    } catch (err) {
      console.error("Detection error:", err);
      setResults(
        files.map((_, i) => ({
          index: i,
          original_image: "",
          error: "网络错误，请检查服务连接",
        }))
      );
    } finally {
      setDetecting(false);
    }
  };

  // Draw canvas annotations with Chinese labels
  useEffect(() => {
    if (!mounted || results.length === 0) return;
    const current = results[selectedResultIdx];
    if (!current?.original_image) return;

    const canvas = annotatedCanvasRef.current;
    if (!canvas) return;

    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Draw original image first
      ctx.drawImage(img, 0, 0);

      // If no objects, just show original
      if (!current.objects?.length) return;

      // Draw each detection box with Chinese label
      (current.objects as DetectionObject[]).forEach((obj: DetectionObject) => {
        if (!obj.bbox) return;
        const { x, y, width: w, height: h } = obj.bbox;
        // bbox values are percentages (0-100), convert to pixel coords
        const px = (x / 100) * img.width;
        const py = (y / 100) * img.height;
        const pw = (w / 100) * img.width;
        const ph = (h / 100) * img.height;

        const color = getLabelColor(obj.label || obj.category || "");

        // Draw bounding box with glow effect
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.strokeRect(px, py, pw, ph);
        ctx.shadowBlur = 0;

        // Draw semi-transparent fill
        ctx.fillStyle = color + "15";
        ctx.fillRect(px, py, pw, ph);

        // Draw label background with rounded corners
        const labelText = `${obj.label} ${(obj.confidence * 100).toFixed(0)}%`;
        const fontSize = Math.max(16, Math.min(img.width, img.height) * 0.025);
        ctx.font = `bold ${fontSize}px "Inter", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif`;
        const tw = ctx.measureText(labelText).width;
        const labelH = fontSize + 10;
        const labelW = tw + 16;
        const labelY = py - labelH > 0 ? py - labelH : py;

        // Rounded rect background
        const radius = 4;
        ctx.beginPath();
        ctx.moveTo(px + radius, labelY);
        ctx.lineTo(px + labelW - radius, labelY);
        ctx.quadraticCurveTo(px + labelW, labelY, px + labelW, labelY + radius);
        ctx.lineTo(px + labelW, labelY + labelH - radius);
        ctx.quadraticCurveTo(px + labelW, labelY + labelH, px + labelW - radius, labelY + labelH);
        ctx.lineTo(px + radius, labelY + labelH);
        ctx.quadraticCurveTo(px, labelY + labelH, px, labelY + labelH - radius);
        ctx.lineTo(px, labelY + radius);
        ctx.quadraticCurveTo(px, labelY, px + radius, labelY);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();

        // Draw label text
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `bold ${fontSize}px "Inter", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif`;
        ctx.fillText(labelText, px + 8, labelY + fontSize + 2);
      });
    };
    img.src = current.original_image;
  }, [results, selectedResultIdx, mounted, labels]);

  if (!mounted) return null;

  const currentResult = results[selectedResultIdx];

  // Group labels by category
  const labelsByCategory = labels.reduce<Record<string, LabelItem[]>>((acc, l) => {
    const cat = l.category || "其他";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(l);
    return acc;
  }, {});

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
                      <img src={URL.createObjectURL(file)} alt={file.name} className="w-full h-full object-cover" />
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

            {/* Detection Results - Original vs Annotated Comparison */}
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
                  <div className="space-y-4">
                    {/* Original vs Annotated Comparison */}
                    <div className="grid grid-cols-2 gap-4">
                      {/* Original Image */}
                      <div className="glass rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-3">
                          <ImageIcon className="w-4 h-4 text-[var(--muted-foreground)]" />
                          <h4 className="text-sm font-semibold">原图</h4>
                        </div>
                        <div className="relative rounded-lg overflow-hidden bg-[var(--muted)]">
                          {currentResult.original_image ? (
                            <img src={currentResult.original_image} alt="原图" className="w-full h-auto" />
                          ) : (
                            <div className="flex items-center justify-center h-48 text-[var(--muted-foreground)] text-sm">
                              无原图
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Annotated Image (Detection Result) */}
                      <div className="glass rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-3">
                          <ScanSearch className="w-4 h-4 text-[var(--primary)]" />
                          <h4 className="text-sm font-semibold">检测结果</h4>
                          {currentResult.objects && currentResult.objects.length > 0 && (
                            <span className="ml-auto text-xs text-[var(--success)] font-medium">
                              识别 {currentResult.objects.length} 个目标
                            </span>
                          )}
                        </div>
                        <div className="relative rounded-lg overflow-hidden bg-[var(--muted)]">
                          {currentResult.error ? (
                            <div className="flex items-center justify-center h-48 text-[var(--error)] text-sm">
                              {currentResult.error}
                            </div>
                          ) : currentResult.original_image ? (
                            <canvas ref={annotatedCanvasRef} className="w-full h-auto" />
                          ) : (
                            <div className="flex items-center justify-center h-48 text-[var(--muted-foreground)] text-sm">
                              无检测图
                            </div>
                          )}
                        </div>
                        {/* Category Legend */}
                        {currentResult.objects && currentResult.objects.length > 0 && (
                          <div className="flex flex-wrap gap-3 mt-3">
                            {Object.entries(
                              currentResult.objects.reduce<Record<string, number>>((acc: Record<string, number>, obj: DetectionObject) => {
                                const key = obj.label || obj.category || "未知";
                                acc[key] = (acc[key] || 0) + 1;
                                return acc;
                              }, {})
                            ).map(([name, count]: [string, number]) => (
                              <div key={name} className="flex items-center gap-1.5 text-xs">
                                <span
                                  className="w-2.5 h-2.5 rounded-full"
                                  style={{ backgroundColor: getLabelColor(name) }}
                                />
                                <span>{name}</span>
                                <span className="text-[var(--muted-foreground)]">({count})</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Scene Info & Structured Results */}
                    <div className="grid grid-cols-2 gap-4">
                      {/* Scene Info & Alerts */}
                      <div className="glass rounded-xl p-4">
                        <h4 className="text-sm font-semibold mb-3">场景信息</h4>
                        {currentResult.scene_type ? (
                          <div className="space-y-3">
                            <div className="p-3 rounded-lg bg-[var(--muted)]">
                              <div className="flex items-center gap-2 mb-1">
                                <ScanSearch className="w-4 h-4 text-[var(--primary)]" />
                                <span className="text-sm font-medium">{currentResult.scene_type}</span>
                              </div>
                              <p className="text-xs text-[var(--muted-foreground)]">{currentResult.scene_description}</p>
                            </div>

                            {currentResult.alerts && currentResult.alerts.length > 0 && (
                              <div className="p-3 rounded-lg border border-[var(--error)]/30 bg-[var(--error)]/5">
                                <p className="text-xs font-medium text-[var(--error)] mb-1">告警信息</p>
                                {currentResult.alerts.map((alert: string, i: number) => (
                                  <p key={i} className="text-xs text-[var(--error)]/80">{alert}</p>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <p className="text-xs text-[var(--muted-foreground)]">{currentResult.error || "无场景信息"}</p>
                        )}
                      </div>

                      {/* Objects Table */}
                      <div className="glass rounded-xl p-4">
                        <h4 className="text-sm font-semibold mb-3">检测目标列表</h4>
                        {currentResult.objects && currentResult.objects.length > 0 ? (
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="text-[var(--muted-foreground)] border-b border-[var(--outline-variant)]">
                                  <th className="pb-2 text-left">标签</th>
                                  <th className="pb-2 text-left">置信度</th>
                                  <th className="pb-2 text-left">属性</th>
                                </tr>
                              </thead>
                              <tbody>
                                {currentResult.objects.map((obj: DetectionObject, i: number) => (
                                  <tr key={i} className="border-b border-[var(--outline-variant)]/50">
                                    <td className="py-2">
                                      <span className="flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getLabelColor(obj.label || obj.category || "") }} />
                                        {obj.label || obj.category}
                                      </span>
                                    </td>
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
                        ) : (
                          <div className="flex items-center justify-center h-20 text-[var(--muted-foreground)] text-sm">
                            {currentResult.error || "无识别结果"}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Task Link */}
                    {taskId && (
                      <div className="flex items-center justify-center gap-2 py-2">
                        <span className="text-xs text-[var(--muted-foreground)]">检测任务已保存</span>
                        <a
                          href={`/detect-tasks?task=${taskId}`}
                          className="text-xs text-[var(--primary)] hover:underline flex items-center gap-1"
                        >
                          在检测任务中查看 <ArrowRight className="w-3 h-3" />
                        </a>
                      </div>
                    )}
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

              {/* Scene Selection */}
              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1.5 flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> 识别场景（可选）
                </label>
                <div className="relative">
                  <select
                    value={selectedSceneId}
                    onChange={(e) => handleSceneChange(e.target.value)}
                    className="w-full bg-[var(--muted)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm appearance-none focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                  >
                    <option value="">全部标签（通用识别）</option>
                    {scenes.map((scene) => (
                      <option key={scene.id} value={scene.id}>{scene.name}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-2.5 w-4 h-4 text-[var(--muted-foreground)] pointer-events-none" />
                </div>
                {selectedSceneId && (
                  <p className="mt-1 text-xs text-[var(--accent)]">
                    已选择场景，自动加载对应标签
                  </p>
                )}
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
                <label className="text-xs text-[var(--muted-foreground)] mb-1.5 flex items-center gap-1">
                  <Tag className="w-3 h-3" /> 识别标签（来自标签管理）
                </label>
                <p className="text-xs text-[var(--muted-foreground)]/60 mb-2">
                  {selectedLabelIds.length === 0 ? "未选择则识别全部标签" : `已选 ${selectedLabelIds.length} 个标签`}
                </p>
                {Object.entries(labelsByCategory).map(([category, items]) => (
                  <div key={category} className="mb-2">
                    <p className="text-xs text-[var(--muted-foreground)]/80 mb-1">{category}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {items.map((label) => (
                        <button
                          key={label.id}
                          onClick={() => toggleLabel(label.id)}
                          className={`px-2.5 py-1 rounded-md text-xs transition-colors flex items-center gap-1 ${
                            selectedLabelIds.includes(label.id)
                              ? "text-white"
                              : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:bg-[var(--surface-container-high)]"
                          }`}
                          style={selectedLabelIds.includes(label.id) ? { backgroundColor: label.color } : undefined}
                        >
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: label.color }} />
                          {label.name}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                {labels.length === 0 && (
                  <p className="text-xs text-[var(--muted-foreground)]/60 italic">
                    暂无标签，请在标签管理中添加
                  </p>
                )}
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
                  <><span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> 识别中...</>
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
                  <input
                    type="file"
                    accept="video/*"
                    className="text-sm file:mr-3 file:py-1.5 file:px-4 file:rounded-lg file:border-0 file:bg-[var(--primary)] file:text-[var(--on-primary)] file:text-xs file:font-medium"
                  />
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
          </div>

          <div className="space-y-4">
            <div className="glass rounded-xl p-5 space-y-5">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-[var(--primary)]" />
                视频检测参数
              </h3>

              <div>
                <label className="text-xs text-[var(--muted-foreground)] mb-1.5 flex items-center gap-1">
                  <Tag className="w-3 h-3" /> 识别标签
                </label>
                <p className="text-xs text-[var(--muted-foreground)]/60">
                  使用标签管理中已配置的标签
                </p>
              </div>

              <button className="w-full py-2.5 rounded-lg text-sm font-medium bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-[var(--on-primary)] hover:opacity-90 flex items-center justify-center gap-2">
                <Play className="w-4 h-4" /> 启动视频检测
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
