"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  ImagePlus,
  Upload,
  X,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { uploadApi, initData } from "@/lib/api";

interface BBox {
  label: string;
  bbox: [number, number, number, number];
  confidence: number;
  algorithm_name: string;
  color: string;
}

interface ImageResult {
  index: number;
  original_image: string;
  annotations: BBox[];
  detection_results: Record<string, unknown>;
}

const COLOR_MAP: Record<string, string> = {
  vehicle_detect: "#3B82F6",
  smoke_fire: "#EF4444",
  plate_recog: "#10B981",
  type_classify: "#F59E0B",
  llm_fallback: "#8B5CF6",
};

const ALGO_LABELS: Record<string, string> = {
  vehicle_detect: "车辆检测",
  smoke_fire: "烟火识别",
  plate_recog: "车牌识别",
  type_classify: "类型分类",
  llm_fallback: "大模型兜底",
};

function drawBBoxesOnCanvas(
  canvas: HTMLCanvasElement,
  imageSrc: string,
  bboxes: BBox[]
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    canvas.width = img.width;
    canvas.height = img.height;
    ctx.drawImage(img, 0, 0);

    for (const bbox of bboxes) {
      const [x1, y1, x2, y2] = bbox.bbox;
      const color = bbox.color || COLOR_MAP[bbox.algorithm_name] || "#6B7280";

      // 绘制矩形框
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);

      // 绘制标签背景
      const label = `${bbox.label} ${(bbox.confidence * 100).toFixed(0)}%`;
      ctx.font = "bold 12px sans-serif";
      const metrics = ctx.measureText(label);
      const textHeight = 14;
      const padding = 4;

      ctx.fillStyle = color;
      ctx.fillRect(x1, y1 - textHeight - padding * 2, metrics.width + padding * 2, textHeight + padding * 2);

      // 绘制标签文字
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(label, x1 + padding, y1 - padding);
    }
  };
  img.src = imageSrc;
}

export default function ImageDetectPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [dagName, setDagName] = useState("交通监控链路");
  const [uploading, setUploading] = useState(false);
  const [results, setResults] = useState<ImageResult[]>([]);
  const [selectedResult, setSelectedResult] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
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
    drawBBoxesOnCanvas(canvasRef.current, result.original_image, result.annotations);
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

  const handleUpload = async () => {
    if (files.length === 0) return;
    setUploading(true);
    setError(null);
    setResults([]);
    try {
      const data = await uploadApi.upload(files, dagName);
      setResults(data.results as ImageResult[]);
      setTaskId(data.task_id as string);
      setSelectedResult(0);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "上传检测失败";
      setError(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[var(--foreground)]">图片检测</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">上传图片进行智能算法分析，支持批量上传（最多20张）</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 左侧：上传区 */}
        <div className="space-y-4">
          {/* DAG选择 */}
          <div className="bg-white rounded-xl border border-[var(--border)] p-4">
            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-2">检测链路</label>
            <select
              value={dagName}
              onChange={(e) => setDagName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[var(--border)] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 focus:border-[var(--primary)]"
            >
              <option value="交通监控链路">交通监控链路（车辆检测 → 车牌识别/类型分类）</option>
              <option value="烟火检测链路">烟火检测链路（烟火识别）</option>
            </select>
          </div>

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
            <ImagePlus className="w-10 h-10 mx-auto text-[var(--muted-foreground)] mb-3" />
            <p className="text-sm text-[var(--foreground)] font-medium">点击或拖拽图片到此处</p>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">支持 JPG、PNG、WebP 格式，最多 20 张</p>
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
                onClick={handleUpload}
                disabled={uploading}
                className="mt-4 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--primary)] text-white text-sm font-medium hover:bg-[#2563EB] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    检测中...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    开始检测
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
          {results.length > 0 ? (
            <>
              {/* Canvas 标注展示 */}
              <div className="bg-white rounded-xl border border-[var(--border)] p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium text-[var(--muted-foreground)]">
                    检测结果 - 图片 {selectedResult + 1}/{results.length}
                  </span>
                  {taskId && (
                    <span className="text-xs text-[var(--muted-foreground)] font-mono">
                      Task: {taskId.slice(0, 8)}
                    </span>
                  )}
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

              {/* 结构化结果 */}
              <div className="bg-white rounded-xl border border-[var(--border)] p-4">
                <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3">检测结果详情</h3>
                <div className="space-y-3">
                  {Object.entries(results[selectedResult]?.detection_results || {}).map(([algoName, result]) => {
                    const r = result as Record<string, unknown>;
                    return (
                      <div key={algoName} className="p-3 rounded-lg bg-[var(--muted)]">
                        <div className="flex items-center gap-2 mb-1">
                          <div
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: COLOR_MAP[algoName] || "#6B7280" }}
                          />
                          <span className="text-sm font-medium text-[var(--foreground)]">
                            {ALGO_LABELS[algoName] || algoName}
                          </span>
                          <span className="text-xs text-[var(--muted-foreground)] font-mono ml-auto">
                            置信度: {typeof r.confidence === "number" ? (r.confidence * 100).toFixed(1) + "%" : "N/A"}
                          </span>
                        </div>
                        <pre className="text-xs text-[var(--muted-foreground)] mt-1 overflow-x-auto whitespace-pre-wrap">
                          {JSON.stringify(r.data || r, null, 2)}
                        </pre>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-xl border border-[var(--border)] p-12 text-center text-[var(--muted-foreground)]">
              <ImagePlus className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-sm">上传图片并检测后，结果将在此展示</p>
              <p className="text-xs mt-1">支持标注框叠加和结构化结果查看</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
