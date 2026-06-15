"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  ImagePlus,
  Upload,
  X,
  Loader2,
  AlertCircle,
  AlertTriangle,
  Eye,
  Tag,
  MapPin,
  ChevronDown,
  ChevronUp,
  ScanSearch,
} from "lucide-react";
import { detectApi, initData } from "@/lib/api";

interface DetectedObject {
  category: string;
  label: string;
  confidence: number;
  bbox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  color: string;
  bbox_percent: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  attributes?: Record<string, string>;
}

interface DetectionResult {
  scene_type: string;
  scene_description: string;
  objects: DetectedObject[];
  alerts: string[];
}

interface ImageResult {
  index: number;
  original_image: string;
  detection: DetectionResult;
  annotations: DetectedObject[];
}

const CATEGORY_COLORS: Record<string, string> = {
  "车辆": "#3B82F6",
  "交通": "#3B82F6",
  "人员": "#10B981",
  "人物": "#10B981",
  "行为": "#8B5CF6",
  "动物": "#F59E0B",
  "环境": "#06B6D4",
  "建筑": "#6366F1",
  "安全": "#EF4444",
  "危险": "#EF4444",
  "烟火": "#EF4444",
  "设施": "#64748B",
  "物品": "#EC4899",
  "水体": "#0EA5E9",
  "植被": "#22C55E",
};

function drawDetectionOnCanvas(
  canvas: HTMLCanvasElement,
  imageSrc: string,
  annotations: DetectedObject[]
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    canvas.width = img.width;
    canvas.height = img.height;
    ctx.drawImage(img, 0, 0);

    for (const obj of annotations) {
      const { bbox_percent, label, confidence, color } = obj;
      // 百分比转换为像素坐标
      const x = bbox_percent.x * img.width;
      const y = bbox_percent.y * img.height;
      const w = bbox_percent.width * img.width;
      const h = bbox_percent.height * img.height;

      // 绘制半透明填充
      ctx.fillStyle = color + "15";
      ctx.fillRect(x, y, w, h);

      // 绘制矩形框
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);

      // 绘制标签背景
      const displayLabel = `${label} ${(confidence * 100).toFixed(0)}%`;
      ctx.font = "bold 13px -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif";
      const metrics = ctx.measureText(displayLabel);
      const textHeight = 16;
      const padding = 5;
      const labelY = y > textHeight + padding * 2 + 4 ? y - 2 : y + h + 2;
      const labelBgY = labelY - textHeight - padding;

      // 圆角背景
      const bgW = metrics.width + padding * 2;
      const bgH = textHeight + padding * 2;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, labelBgY, bgW, bgH, 3);
      ctx.fill();

      // 标签文字
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(displayLabel, x + padding, labelY - padding);
    }
  };
  img.src = imageSrc;
}

export default function ImageDetectPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [detecting, setDetecting] = useState(false);
  const [results, setResults] = useState<ImageResult[]>([]);
  const [selectedResult, setSelectedResult] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [expandedObj, setExpandedObj] = useState<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    initData().catch(() => {});
  }, []);

  // 绘制选中结果到Canvas
  useEffect(() => {
    if (results.length === 0 || !canvasRef.current) return;
    const result = results[selectedResult];
    if (!result) return;
    drawDetectionOnCanvas(canvasRef.current, result.original_image, result.annotations);
  }, [results, selectedResult]);

  const handleFileSelect = useCallback((newFiles: FileList | null) => {
    if (!newFiles) return;
    const arr = Array.from(newFiles).slice(0, 20 - files.length);
    setFiles((prev) => [...prev, ...arr]);
    const newPreviews = arr.map((f) => URL.createObjectURL(f));
    setPreviews((prev) => [...prev, ...newPreviews]);
    setResults([]);
    setError(null);
  }, [files.length]);

  const removeFile = useCallback((index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    handleFileSelect(e.dataTransfer.files);
  }, [handleFileSelect]);

  const handleDetect = async () => {
    if (files.length === 0) return;
    setDetecting(true);
    setError(null);
    setResults([]);
    try {
      const data = await detectApi.detect(files);
      setResults(data.results as ImageResult[]);
      setTaskId(data.task_id as string);
      setSelectedResult(0);
      setExpandedObj(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "检测失败";
      setError(msg);
    } finally {
      setDetecting(false);
    }
  };

  const currentResult = results[selectedResult];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[var(--foreground)]">图片智能检测</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">
          上传图片进行多模态智能识别，支持车辆、人员、行为、环境等各类场景的实时识别，识别类型以中文标注
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 左侧：上传区 */}
        <div className="space-y-4">
          {/* 拖拽上传区域 */}
          <div
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            onClick={() => fileInputRef.current?.click()}
            className="bg-white rounded-xl border-2 border-dashed border-[var(--border)] hover:border-[var(--primary)] p-8 text-center cursor-pointer transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => handleFileSelect(e.target.files)}
            />
            <ScanSearch className="w-10 h-10 mx-auto text-[var(--muted-foreground)] mb-3" />
            <p className="text-sm text-[var(--foreground)] font-medium">点击或拖拽图片到此处</p>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">
              多模态 AI 识别，支持各类场景 · JPG / PNG / WebP，最多 20 张
            </p>
          </div>

          {/* 文件列表 */}
          {files.length > 0 && (
            <div className="bg-white rounded-xl border border-[var(--border)] p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-[var(--muted-foreground)]">
                  已选择 {files.length} 张图片
                </span>
                <button
                  onClick={() => {
                    previews.forEach((p) => URL.revokeObjectURL(p));
                    setFiles([]);
                    setPreviews([]);
                    setResults([]);
                  }}
                  className="text-xs text-[var(--destructive)] hover:underline"
                >
                  清空
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {previews.map((preview, i) => (
                  <div key={i} className="relative group aspect-square rounded-lg overflow-hidden border border-[var(--border)]">
                    <img src={preview} alt="" className="w-full h-full object-cover" />
                    <button
                      onClick={(e) => { e.stopPropagation(); removeFile(i); }}
                      className="absolute top-1 right-1 w-5 h-5 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3 text-white" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                onClick={handleDetect}
                disabled={detecting}
                className="mt-4 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--primary)] text-white text-sm font-medium hover:bg-[#2563EB] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {detecting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    AI 识别中...
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4" />
                    开始智能识别
                  </>
                )}
              </button>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[var(--destructive)] mt-0.5 shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}
        </div>

        {/* 右侧：结果展示 */}
        <div className="space-y-4">
          {currentResult ? (
            <>
              {/* 场景信息卡 */}
              <div className="bg-white rounded-xl border border-[var(--border)] p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="px-2.5 py-1 rounded-md bg-[var(--primary)]/10 text-[var(--primary)] text-xs font-medium">
                    {currentResult.detection.scene_type}
                  </div>
                  {taskId && (
                    <span className="text-xs text-[var(--muted-foreground)] font-mono ml-auto">
                      Task: {taskId.slice(0, 8)}
                    </span>
                  )}
                </div>
                <p className="text-sm text-[var(--foreground)]">
                  {currentResult.detection.scene_description}
                </p>
                {/* 告警信息 */}
                {currentResult.detection.alerts && currentResult.detection.alerts.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {currentResult.detection.alerts.map((alert, i) => (
                      <div key={i} className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 rounded-md px-2.5 py-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        {alert}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Canvas 标注展示 */}
              <div className="bg-white rounded-xl border border-[var(--border)] p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium text-[var(--muted-foreground)]">
                    识别标注 - 图片 {selectedResult + 1}/{results.length}
                  </span>
                  <span className="text-xs text-[var(--muted-foreground)]">
                    共识别 {currentResult.annotations.length} 个目标
                  </span>
                </div>
                <div className="relative rounded-lg overflow-hidden bg-gray-100 flex items-center justify-center min-h-[300px]">
                  <canvas
                    ref={canvasRef}
                    className="max-w-full max-h-[500px] object-contain"
                  />
                </div>
              </div>

              {/* 缩略图选择 */}
              {results.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {results.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setSelectedResult(i)}
                      className={`shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-colors ${
                        i === selectedResult
                          ? "border-[var(--primary)]"
                          : "border-[var(--border)] hover:border-[var(--primary)]/50"
                      }`}
                    >
                      <img src={results[i].original_image} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* 识别目标详情列表 */}
              <div className="bg-white rounded-xl border border-[var(--border)] p-4">
                <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3 flex items-center gap-2">
                  <Tag className="w-4 h-4" />
                  识别目标详情
                </h3>
                {currentResult.annotations.length > 0 ? (
                  <div className="space-y-2">
                    {currentResult.annotations.map((obj, i) => (
                      <div key={i} className="rounded-lg border border-[var(--border)] overflow-hidden">
                        <button
                          onClick={() => setExpandedObj(expandedObj === i ? null : i)}
                          className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-gray-50 transition-colors"
                        >
                          <div
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: obj.color }}
                          />
                          <span className="text-sm font-medium text-[var(--foreground)]">
                            {obj.label}
                          </span>
                          <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-[var(--muted-foreground)]">
                            {obj.category}
                          </span>
                          <span className="text-xs text-[var(--muted-foreground)] ml-auto font-mono">
                            {(obj.confidence * 100).toFixed(0)}%
                          </span>
                          {expandedObj === i ? (
                            <ChevronUp className="w-4 h-4 text-[var(--muted-foreground)]" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[var(--muted-foreground)]" />
                          )}
                        </button>
                        {expandedObj === i && (
                          <div className="px-3 pb-3 pt-1 border-t border-[var(--border)]">
                            {/* 位置信息 */}
                            <div className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] mb-2">
                              <MapPin className="w-3 h-3" />
                              位置: x={(obj.bbox_percent.x * 100).toFixed(0)}%, y={(
                                obj.bbox_percent.y * 100
                              ).toFixed(0)}
                              %, w={(obj.bbox_percent.width * 100).toFixed(0)}%, h={(
                                obj.bbox_percent.height * 100
                              ).toFixed(0)}
                              %
                            </div>
                            {/* 属性列表 */}
                            {obj.attributes && Object.keys(obj.attributes).length > 0 && (
                              <div className="space-y-1">
                                {Object.entries(obj.attributes).map(([key, value]) => (
                                  <div key={key} className="flex items-center gap-2 text-xs">
                                    <span className="text-[var(--muted-foreground)]">{key}:</span>
                                    <span className="text-[var(--foreground)]">{value}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--muted-foreground)]">未识别到具体目标</p>
                )}
              </div>

              {/* 类别统计 */}
              {currentResult.annotations.length > 0 && (
                <div className="bg-white rounded-xl border border-[var(--border)] p-4">
                  <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3">类别统计</h3>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(
                      currentResult.annotations.reduce<Record<string, number>>((acc, obj) => {
                        acc[obj.category] = (acc[obj.category] || 0) + 1;
                        return acc;
                      }, {})
                    ).map(([category, count]) => (
                      <div
                        key={category}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] text-sm"
                      >
                        <div
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: CATEGORY_COLORS[category] || "#6B7280" }}
                        />
                        <span className="text-[var(--foreground)]">{category}</span>
                        <span className="text-[var(--muted-foreground)] font-mono">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="bg-white rounded-xl border border-[var(--border)] p-12 text-center text-[var(--muted-foreground)]">
              <ScanSearch className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-sm">上传图片并识别后，结果将在此展示</p>
              <p className="text-xs mt-1">多模态 AI 自动识别各类目标，中文标注结果</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
