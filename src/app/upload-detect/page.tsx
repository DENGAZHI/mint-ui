'use client';

import { useState, useEffect, useCallback } from 'react';
import { detectApi, labelApi, sceneApi, modelApi } from '@/lib/api';

// Types
interface DetectionObject {
  label: string;
  confidence: number;
  bbox: { x: number; y: number; width: number; height: number };
  segmentation_desc?: string;
  attributes?: string;
  color: string;
}

interface ImageResult {
  index: number;
  original_image: string;
  scene_type?: string;
  scene_description?: string;
  environment_description?: string;
  objects?: DetectionObject[];
  alerts?: string[];
  error?: string;
}

interface VideoFrameResult {
  index: number;
  timestamp: number;
  base64: string;
  scene_type: string;
  scene_description: string;
  objects: DetectionObject[];
  alerts: string[];
  matched_labels: string[];
  is_keyframe: boolean;
  keyframe_reason: string;
}

interface VideoReport {
  summary: {
    total_frames: number;
    keyframe_count: number;
    total_objects: number;
    total_alerts: number;
    scene_types: string[];
    matched_labels: string[];
  };
  label_analysis: Array<{
    label: string;
    total_count: number;
    frame_indices: number[];
    avg_confidence: number;
    max_confidence: number;
  }>;
  keyframes: Array<{
    index: number;
    timestamp: number;
    scene_type: string;
    keyframe_reason: string;
    matched_labels: string[];
    object_count: number;
    alerts: string[];
  }>;
  alerts_summary: string[];
  timeline: Array<{
    index: number;
    timestamp: number;
    scene_type: string;
    is_keyframe: boolean;
    object_count: number;
    matched_labels: string[];
  }>;
}

interface Label {
  id: string;
  name: string;
  description: string;
  category: string;
  color: string;
  is_enabled: boolean;
}

interface Scene {
  id: string;
  name: string;
  description: string;
  category: string;
  is_enabled: boolean;
  labels?: { id: string; name: string; color: string; category: string; description: string }[];
}

interface ModelItem {
  id: string;
  name: string;
  model_id: string;
  provider: string;
  is_default: boolean;
  is_enabled: boolean;
}

type OutputMode = 'detect' | 'segment' | 'detect_segment';

const OUTPUT_MODE_OPTIONS: { value: OutputMode; label: string; desc: string }[] = [
  { value: 'detect', label: '检测', desc: '矩形框标注目标位置' },
  { value: 'segment', label: '分割', desc: '描述目标区域轮廓' },
  { value: 'detect_segment', label: '检测+分割', desc: '同时标注框和区域描述' },
];

export default function UploadDetectPage() {
  const [inputMode, setInputMode] = useState<'image' | 'video'>('image');
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [streamUrl, setStreamUrl] = useState('');
  const [streamType, setStreamType] = useState<'rtsp' | 'gb28181' | 'hls'>('rtsp');
  const [frameInterval, setFrameInterval] = useState(2);
  const [videoInputType, setVideoInputType] = useState<'file' | 'stream'>('file');
  const [labels, setLabels] = useState<Label[]>([]);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [selectedScene, setSelectedScene] = useState<string>('');
  const [outputMode, setOutputMode] = useState<OutputMode>('detect');
  const [threshold, setThreshold] = useState(0.5);
  const [detecting, setDetecting] = useState(false);
  const [detectingProgress, setDetectingProgress] = useState('');
  const [results, setResults] = useState<ImageResult[]>([]);
  const [currentResultIdx, setCurrentResultIdx] = useState(0);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  const [zoomedObjects, setZoomedObjects] = useState<DetectionObject[] | null>(null);
  const [models, setModels] = useState<ModelItem[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string>('');
  const [lastTokenUsage, setLastTokenUsage] = useState<{ input_tokens: number; output_tokens: number; total_tokens: number; input_cost: number; output_cost: number; total_cost: number; model_name: string } | null>(null);
  const [videoFrames, setVideoFrames] = useState<VideoFrameResult[]>([]);
  const [videoReport, setVideoReport] = useState<VideoReport | null>(null);
  const [videoTab, setVideoTab] = useState<'report' | 'frames'>('report');
  const [currentFrameIdx, setCurrentFrameIdx] = useState(0);

  useEffect(() => {
    loadLabels();
    loadScenes();
    loadModels();
  }, []);

  const loadLabels = async () => {
    try {
      const data = await labelApi.list();
      setLabels((data || []) as unknown as Label[]);
    } catch { /* ignore */ }
  };

  const loadScenes = async () => {
    try {
      const data = await sceneApi.list(true);
      setScenes((data || []) as unknown as Scene[]);
    } catch { /* ignore */ }
  };

  const loadModels = async () => {
    try {
      const data = await modelApi.list(true);
      const modelList = (data || []) as unknown as ModelItem[];
      setModels(modelList);
      const defaultModel = modelList.find((m) => m.is_default);
      if (defaultModel) setSelectedModelId(defaultModel.id);
      else if (modelList.length > 0) setSelectedModelId(modelList[0].id);
    } catch { /* ignore */ }
  };

  // Handle file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList) return;
    const newFiles = Array.from(fileList).slice(0, 20);
    setFiles(newFiles);
    setResults([]);
    setCurrentResultIdx(0);

    const newPreviews = newFiles.map((f) => URL.createObjectURL(f));
    setPreviews(newPreviews);
  };

  // Handle video file selection
  const handleVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVideoFile(file);
    setVideoPreview(URL.createObjectURL(file));
    setResults([]);
    setCurrentResultIdx(0);
  };

  // Handle scene selection
  const handleSceneSelect = (sceneId: string) => {
    setSelectedScene(sceneId);
    if (sceneId) {
      const scene = scenes.find((s) => s.id === sceneId);
      if (scene?.labels) {
        setSelectedLabels(scene.labels.map((l) => l.name));
        return;
      }
    }
    setSelectedLabels([]);
  };

  // Toggle label selection
  const toggleLabel = (name: string) => {
    setSelectedLabels((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
    setSelectedScene('');
  };

  // Group labels by category
  const groupedLabels = labels.reduce<Record<string, Label[]>>((acc, l) => {
    const cat = l.category || '其他';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(l);
    return acc;
  }, {});

  // Start detection
  const handleDetect = async () => {
    if (inputMode === 'video') {
      await handleVideoDetect();
      return;
    }
    if (files.length === 0) return;
    setDetecting(true);
    setResults([]);
    setLastTokenUsage(null);

    try {
      const res = await detectApi.detect(files, {
        scene_id: selectedScene || undefined,
        label_names: selectedLabels.length > 0 ? selectedLabels : labels.map((l) => l.name),
        threshold,
        output_mode: outputMode,
        model_id: selectedModelId || undefined,
      });
      if (res?.results) {
        setResults(res.results);
        setCurrentResultIdx(0);
      }
      if (res?.token_usage) {
        setLastTokenUsage({
          input_tokens: res.token_usage.input_tokens,
          output_tokens: res.token_usage.output_tokens,
          total_tokens: res.token_usage.total_tokens,
          input_cost: res.token_usage.input_cost || 0,
          output_cost: res.token_usage.output_cost || 0,
          total_cost: res.token_usage.total_cost || 0,
          model_name: res.model?.name || '未知',
        });
      }
    } catch {
      setResults([{ index: 0, original_image: '', error: '检测失败，请重试' }]);
    } finally {
      setDetecting(false);
      setDetectingProgress('');
    }
  };

  // 浏览器端提取视频帧（避免上传大视频文件被代理413拦截）
  // 计算帧的感知指纹（缩放到小尺寸后取灰度值）
  const computeFrameFingerprint = (ctx: CanvasRenderingContext2D, w: number, h: number): Uint8Array => {
    const sampleSize = 16;
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = sampleSize;
    tempCanvas.height = sampleSize;
    const tempCtx = tempCanvas.getContext('2d')!;
    tempCtx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, sampleSize, sampleSize);
    const imageData = tempCtx.getImageData(0, 0, sampleSize, sampleSize);
    const gray = new Uint8Array(sampleSize * sampleSize);
    for (let i = 0; i < sampleSize * sampleSize; i++) {
      const r = imageData.data[i * 4];
      const g = imageData.data[i * 4 + 1];
      const b = imageData.data[i * 4 + 2];
      gray[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    }
    return gray;
  };

  // 比较两个帧指纹，返回相似度 (0=完全不同, 1=完全相同)
  const compareFingerprints = (a: Uint8Array, b: Uint8Array): number => {
    if (a.length !== b.length) return 0;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
      diff += Math.abs(a[i] - b[i]);
    }
    const maxDiff = a.length * 255;
    return 1 - diff / maxDiff;
  };

  const extractVideoFrames = async (file: File): Promise<Array<{ base64: string; timestamp: number }>> => {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.preload = 'auto';
      video.muted = true;
      video.playsInline = true;

      const url = URL.createObjectURL(file);
      video.src = url;

      const extractedFrames: Array<{ base64: string; timestamp: number }> = [];
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('无法创建 Canvas 上下文'));
        return;
      }

      video.onloadedmetadata = () => {
        const duration = video.duration;
        if (!duration || !isFinite(duration)) {
          URL.revokeObjectURL(url);
          reject(new Error('无法获取视频时长'));
          return;
        }

        // 设置 canvas 尺寸（限制最大分辨率以减小帧图片体积）
        const maxDim = 1280;
        let w = video.videoWidth;
        let h = video.videoHeight;
        if (w > maxDim || h > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        canvas.width = w;
        canvas.height = h;

        const interval = frameInterval;
        const timestamps: number[] = [];
        for (let t = 0; t < duration; t += interval) {
          timestamps.push(Math.round(t * 10) / 10);
        }
        // 确保最后帧
        if (timestamps.length === 0 || timestamps[timestamps.length - 1] < duration - 0.5) {
          timestamps.push(Math.round((duration - 0.1) * 10) / 10);
        }

        // 限制最大帧数
        const maxFrames = 30;
        const finalTimestamps = timestamps.length > maxFrames
          ? timestamps.filter((_, i) => i % Math.ceil(timestamps.length / maxFrames) === 0 || i === timestamps.length - 1)
          : timestamps;

        let currentIdx = 0;
        let prevFingerprint: Uint8Array | null = null;
        let skippedCount = 0;
        const similarityThreshold = 0.96; // 相似度超过96%视为相同帧

        const seekNext = () => {
          if (currentIdx >= finalTimestamps.length) {
            URL.revokeObjectURL(url);
            resolve(extractedFrames);
            return;
          }
          video.currentTime = finalTimestamps[currentIdx];
        };

        video.onseeked = () => {
          try {
            ctx.drawImage(video, 0, 0, w, h);

            // 帧去重：比较当前帧与上一帧的相似度
            const currentFingerprint = computeFrameFingerprint(ctx, w, h);
            const isFirstFrame = prevFingerprint === null;
            const isLastFrame = currentIdx === finalTimestamps.length - 1;

            if (!isFirstFrame && !isLastFrame && prevFingerprint) {
              const similarity = compareFingerprints(prevFingerprint, currentFingerprint);
              if (similarity >= similarityThreshold) {
                // 帧过于相似，跳过
                skippedCount++;
                currentIdx++;
                setDetectingProgress(`正在提取帧 ${currentIdx}/${finalTimestamps.length}${skippedCount > 0 ? ` (已跳过${skippedCount}个重复帧)` : ''}...`);
                seekNext();
                return;
              }
            }

            prevFingerprint = currentFingerprint;

            const base64 = canvas.toDataURL('image/jpeg', 0.85);
            extractedFrames.push({
              base64,
              timestamp: finalTimestamps[currentIdx],
            });
          } catch {
            // 某些帧可能无法绘制，跳过
          }
          currentIdx++;
          setDetectingProgress(`正在提取帧 ${currentIdx}/${finalTimestamps.length}${skippedCount > 0 ? ` (已跳过${skippedCount}个重复帧)` : ''}...`);
          seekNext();
        };

        video.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error('视频加载失败'));
        };

        seekNext();
      };

      video.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('视频加载失败，请检查视频格式'));
      };
    });
  };

  const handleVideoDetect = async () => {
    if (!videoFile && !streamUrl) return;
    setDetecting(true);
    setResults([]);
    setVideoFrames([]);
    setVideoReport(null);
    setLastTokenUsage(null);

    try {
      if (videoFile) {
        // 浏览器端提取帧 → 只发送帧图片给后端 → 绕过413
        setDetectingProgress('正在提取视频帧...');
        const extractedFrames = await extractVideoFrames(videoFile);

        if (extractedFrames.length === 0) {
          setResults([{ index: 0, original_image: '', error: '未能从视频中提取任何帧，请检查视频文件' }]);
          return;
        }

        setDetectingProgress(`已提取 ${extractedFrames.length} 帧，正在逐帧识别...`);

        const payload = {
          frames: extractedFrames,
          label_names: selectedLabels.length > 0 ? selectedLabels : labels.map((l) => l.name),
          model_id: selectedModelId || undefined,
          output_mode: outputMode,
          threshold,
        };

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 300000);
        const response = await fetch('/api/detect-frames', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        let json: { success?: boolean; error?: string; data?: Record<string, unknown> } = {};
        try {
          json = await response.json();
        } catch {
          setResults([{ index: 0, original_image: '', error: `检测失败: 服务器返回非预期响应 (HTTP ${response.status})` }]);
          return;
        }

        if (!response.ok) {
          setResults([{ index: 0, original_image: '', error: json.error || `请求失败 (${response.status})` }]);
          return;
        }

        if (json.success && json.data) {
          const data = json.data as {
            frames?: VideoFrameResult[];
            report?: VideoReport;
            token_usage?: { input_tokens: number; output_tokens: number; total_tokens: number; input_cost?: number; output_cost?: number; total_cost?: number; };
            model?: { name: string; };
          };
          if (data.frames) {
            setVideoFrames(data.frames);
            setCurrentFrameIdx(0);
          }
          if (data.report) {
            setVideoReport(data.report);
            setVideoTab('report');
          }
          if (data.token_usage) {
            setLastTokenUsage({
              input_tokens: data.token_usage.input_tokens,
              output_tokens: data.token_usage.output_tokens,
              total_tokens: data.token_usage.total_tokens,
              input_cost: data.token_usage.input_cost || 0,
              output_cost: data.token_usage.output_cost || 0,
              total_cost: data.token_usage.total_cost || 0,
              model_name: data.model?.name || '未知',
            });
          }
        } else {
          setResults([{ index: 0, original_image: '', error: json.error || '视频帧检测失败' }]);
        }
      } else if (streamUrl) {
        // 视频流地址走原有的 detect-video 接口
        setDetectingProgress('正在连接视频流并分析...');

        const payload: Record<string, string | number | string[]> = {
          output_mode: outputMode,
          frame_interval: frameInterval,
          max_frames: 20,
          stream_url: streamUrl,
          stream_type: streamType,
        };
        if (selectedModelId) payload.model_id = selectedModelId;
        payload.label_names = selectedLabels.length > 0 ? selectedLabels : labels.map((l) => l.name);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 300000);
        const response = await fetch('/api/detect-video', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        let json: { success?: boolean; error?: string; data?: Record<string, unknown> } = {};
        try {
          json = await response.json();
        } catch {
          setResults([{ index: 0, original_image: '', error: `检测失败: 服务器返回非预期响应 (HTTP ${response.status})` }]);
          return;
        }

        if (!response.ok) {
          setResults([{ index: 0, original_image: '', error: json.error || `请求失败 (${response.status})` }]);
          return;
        }

        if (json.success && json.data) {
          const data = json.data as {
            frames?: VideoFrameResult[];
            report?: VideoReport;
            token_usage?: { input_tokens: number; output_tokens: number; total_tokens: number; input_cost?: number; output_cost?: number; total_cost?: number; };
            model?: { name: string; };
          };
          if (data.frames) {
            setVideoFrames(data.frames);
            setCurrentFrameIdx(0);
          }
          if (data.report) {
            setVideoReport(data.report);
            setVideoTab('report');
          }
          if (data.token_usage) {
            setLastTokenUsage({
              input_tokens: data.token_usage.input_tokens,
              output_tokens: data.token_usage.output_tokens,
              total_tokens: data.token_usage.total_tokens,
              input_cost: data.token_usage.input_cost || 0,
              output_cost: data.token_usage.output_cost || 0,
              total_cost: data.token_usage.total_cost || 0,
              model_name: data.model?.name || '未知',
            });
          }
        } else {
          setResults([{ index: 0, original_image: '', error: json.error || '视频流检测失败' }]);
        }
      }
    } catch (err) {
      console.error('[upload-detect] 视频检测错误:', err);
      let msg = '视频检测失败，请重试';
      if (err instanceof DOMException && err.name === 'AbortError') {
        msg = '视频检测超时，请缩短视频或增大帧间隔后重试';
      } else if (err instanceof Error) {
        msg = `检测失败: ${err.message}`;
      }
      setResults([{ index: 0, original_image: '', error: msg }]);
    } finally {
      setDetecting(false);
      setDetectingProgress('');
    }
  };

  const currentResult = results[currentResultIdx];

  // Group detected objects by label for legend
  const objectStats = useCallback((objects?: DetectionObject[]) => {
    if (!objects) return [];
    const map = new Map<string, { count: number; color: string }>();
    objects.forEach((o) => {
      const existing = map.get(o.label);
      if (existing) existing.count++;
      else map.set(o.label, { count: 1, color: o.color });
    });
    return Array.from(map.entries()).map(([label, data]) => ({ label, ...data }));
  }, []);

  const stats = objectStats(currentResult?.objects);

  // Render annotation overlay with bounding boxes
  const renderBboxOverlay = (objects?: DetectionObject[]) => {
    if (!objects || objects.length === 0) return null;
    if (outputMode === 'segment') return null; // 分割模式不画框

    return (
      <div className="absolute inset-0 pointer-events-none">
        {objects.map((obj, idx) => {
          const { x, y, width, height } = obj.bbox || { x: 0, y: 0, width: 0, height: 0 };
          const hasValidBbox = width > 0 && height > 0;
          if (hasValidBbox) {
            return (
              <div key={idx} className="absolute" style={{ left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` }}>
                {/* Bounding box */}
                <div
                  className="w-full h-full rounded-sm"
                  style={{
                    border: `2px solid ${obj.color}`,
                    boxShadow: `0 0 6px ${obj.color}60`,
                    backgroundColor: `${obj.color}10`,
                  }}
                />
                {/* Label tag */}
                <div
                  className="absolute -top-7 left-0 px-1.5 py-0.5 rounded text-[11px] font-medium whitespace-nowrap leading-tight"
                  style={{
                    backgroundColor: obj.color,
                    color: '#fff',
                    boxShadow: `0 1px 4px ${obj.color}80`,
                  }}
                >
                  {obj.label} {Math.round(obj.confidence * 100)}%
                </div>
              </div>
            );
          }
          // No valid bbox — show floating label at image top area
          return (
            <div key={idx} className="absolute" style={{ left: '50%', top: `${15 + idx * 8}%`, transform: 'translateX(-50%)' }}>
              <div
                className="px-2 py-1 rounded text-xs font-medium whitespace-nowrap"
                style={{
                  backgroundColor: obj.color,
                  color: '#fff',
                  boxShadow: `0 2px 6px ${obj.color}80`,
                }}
              >
                {obj.label} {Math.round(obj.confidence * 100)}%
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-screen p-6">
      <div className="flex gap-6">
        {/* Left: Main content */}
        <div className="flex-1 min-w-0 space-y-6">
          {/* Upload area */}
          <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-6">
            {/* Input mode tabs */}
            <div className="flex items-center gap-1 mb-4 p-1 bg-white/[0.04] rounded-lg w-fit">
              <button
                onClick={() => setInputMode('image')}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                  inputMode === 'image' ? 'bg-[#7C5CFF]/20 text-[#7C5CFF]' : 'text-white/40 hover:text-white/60'
                }`}
              >
                图片上传
              </button>
              <button
                onClick={() => setInputMode('video')}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                  inputMode === 'video' ? 'bg-[#7C5CFF]/20 text-[#7C5CFF]' : 'text-white/40 hover:text-white/60'
                }`}
              >
                视频检测
              </button>
            </div>

            {inputMode === 'image' ? (
              <>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-white">上传图片</h2>
                  {files.length > 0 && (
                    <button
                      onClick={() => { setFiles([]); setPreviews([]); setResults([]); }}
                      className="text-xs text-red-400 hover:text-red-300"
                    >
                      清空
                    </button>
                  )}
                </div>
                <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-white/10 rounded-xl cursor-pointer hover:border-[#7C5CFF]/50 transition-colors">
                  <svg className="w-10 h-10 text-white/30 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span className="text-sm text-white/40">拖拽或点击上传</span>
                  <span className="text-xs text-white/20 mt-1">JPEG / PNG / BMP / TIFF · 最多 20 张</span>
                  <input type="file" multiple accept="image/*" className="hidden" onChange={handleFileChange} />
                </label>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-white">视频检测</h2>
                  {(videoFile || streamUrl) && (
                    <button
                      onClick={() => { setVideoFile(null); setStreamUrl(''); setResults([]); }}
                      className="text-xs text-red-400 hover:text-red-300"
                    >
                      清空
                    </button>
                  )}
                </div>
                {/* Video input mode: file or stream */}
                <div className="flex gap-2 mb-4">
                  <button
                    onClick={() => setVideoInputType('file')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      videoInputType === 'file' ? 'bg-[#7C5CFF]/20 text-[#7C5CFF] border border-[#7C5CFF]/30' : 'text-white/40 border border-white/10'
                    }`}
                  >
                    上传视频文件
                  </button>
                  <button
                    onClick={() => setVideoInputType('stream')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      videoInputType === 'stream' ? 'bg-[#7C5CFF]/20 text-[#7C5CFF] border border-[#7C5CFF]/30' : 'text-white/40 border border-white/10'
                    }`}
                  >
                    视频流地址
                  </button>
                </div>

                {videoInputType === 'file' ? (
                  <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-white/10 rounded-xl cursor-pointer hover:border-[#7C5CFF]/50 transition-colors">
                    <svg className="w-10 h-10 text-white/30 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                    <span className="text-sm text-white/40">拖拽或点击上传视频</span>
                    <span className="text-xs text-white/20 mt-1">MP4 / AVI / MOV / MKV · 帧在本地提取，不受文件大小限制</span>
                    {videoFile && <span className="text-xs text-[#69E7FF] mt-2">{videoFile.name}</span>}
                    <input type="file" accept="video/*" className="hidden" onChange={handleVideoChange} />
                  </label>
                ) : (
                  <div className="space-y-3">
                    {/* Stream type selector */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => setStreamType('gb28181')}
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                          streamType === 'gb28181' ? 'bg-[#69E7FF]/20 text-[#69E7FF] border border-[#69E7FF]/30' : 'text-white/40 border border-white/10'
                        }`}
                      >
                        国标 GB/T 28181
                      </button>
                      <button
                        onClick={() => setStreamType('rtsp')}
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                          streamType === 'rtsp' ? 'bg-[#69E7FF]/20 text-[#69E7FF] border border-[#69E7FF]/30' : 'text-white/40 border border-white/10'
                        }`}
                      >
                        RTSP
                      </button>
                      <button
                        onClick={() => setStreamType('hls')}
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                          streamType === 'hls' ? 'bg-[#69E7FF]/20 text-[#69E7FF] border border-[#69E7FF]/30' : 'text-white/40 border border-white/10'
                        }`}
                      >
                        HLS
                      </button>
                    </div>
                    <input
                      type="text"
                      value={streamUrl}
                      onChange={(e) => setStreamUrl(e.target.value)}
                      placeholder={
                        streamType === 'gb28181'
                          ? '国标设备编码，如 34020000001320000001'
                          : streamType === 'rtsp'
                          ? 'RTSP地址，如 rtsp://192.168.1.100:554/stream'
                          : 'HLS地址，如 http://192.168.1.100:8080/live/stream.m3u8'
                      }
                      className="w-full bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-[#7C5CFF]/50"
                    />
                  </div>
                )}

                {/* Frame interval setting */}
                <div className="mt-4 flex items-center gap-3">
                  <span className="text-xs text-white/40">帧采样间隔</span>
                  <input
                    type="range"
                    min={1}
                    max={30}
                    value={frameInterval}
                    onChange={(e) => setFrameInterval(Number(e.target.value))}
                    className="flex-1 accent-[#7C5CFF]"
                  />
                  <span className="text-xs text-white/60 w-16 text-right">每 {frameInterval} 秒</span>
                </div>
              </>
            )}
          </div>

          {/* Uploaded files preview */}
          {files.length > 0 && (
            <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-6">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-white/60">已上传 {files.length}/20</span>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {previews.map((src, i) => (
                  <div key={i} className="shrink-0 w-20 h-20 rounded-lg overflow-hidden border border-white/10">
                    <img src={src} alt="" className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Results area */}
          {results.length > 0 && (
            <div className="space-y-6">
              {/* Result navigation */}
              {results.length > 1 && (
                <div className="flex items-center gap-2">
                  {results.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setCurrentResultIdx(i)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                        i === currentResultIdx
                          ? 'bg-[#7C5CFF] text-white'
                          : 'bg-white/[0.06] text-white/40 hover:text-white/60'
                      }`}
                    >
                      图片 {i + 1}
                    </button>
                  ))}
                </div>
              )}

              {currentResult?.error ? (
                <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 text-center">
                  <p className="text-red-400">{currentResult.error}</p>
                </div>
              ) : currentResult ? (
                <>
                  {/* Scene info */}
                  <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
                    <div className="grid grid-cols-3 gap-4 text-sm">
                      <div>
                        <span className="text-white/40">场景类型</span>
                        <p className="text-white font-medium mt-0.5">{currentResult.scene_type || '-'}</p>
                      </div>
                      <div>
                        <span className="text-white/40">场景描述</span>
                        <p className="text-white font-medium mt-0.5">{currentResult.scene_description || '-'}</p>
                      </div>
                      <div>
                        <span className="text-white/40">环境描述</span>
                        <p className="text-white font-medium mt-0.5">{currentResult.environment_description || '-'}</p>
                      </div>
                    </div>
                  </div>

                  {/* Image comparison: Original vs Detection Result */}
                  <div className="grid grid-cols-2 gap-4">
                    {/* Original image */}
                    <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-4">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-semibold text-white/70">原图</h3>
                        <button
                          onClick={() => { setZoomedImage(currentResult.original_image); setZoomedObjects(null); }}
                          className="text-xs text-[#69E7FF] hover:underline"
                        >
                          放大查看
                        </button>
                      </div>
                      <div
                        className="relative cursor-zoom-in"
                        onDoubleClick={() => { setZoomedImage(currentResult.original_image); setZoomedObjects(null); }}
                      >
                        <img
                          src={currentResult.original_image}
                          alt="原图"
                          className="w-full h-auto rounded-lg"
                        />
                      </div>
                    </div>

                    {/* Detection result */}
                    <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-4">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-semibold text-white/70">
                          检测结果
                          {currentResult.objects && currentResult.objects.length > 0 && (
                            <span className="ml-2 text-[#62FAD3]">
                              识别 {currentResult.objects.length} 个目标
                            </span>
                          )}
                        </h3>
                        <button
                          onClick={() => { setZoomedImage(currentResult.original_image); setZoomedObjects(currentResult.objects || null); }}
                          className="text-xs text-[#69E7FF] hover:underline"
                        >
                          放大查看
                        </button>
                      </div>
                      <div
                        className="relative cursor-zoom-in"
                        onDoubleClick={() => { setZoomedImage(currentResult.original_image); setZoomedObjects(currentResult.objects || null); }}
                      >
                        <img
                          src={currentResult.original_image}
                          alt="检测结果"
                          className="w-full h-auto rounded-lg"
                        />
                        {/* Annotation overlay */}
                        {renderBboxOverlay(currentResult.objects)}
                      </div>
                      {/* Legend */}
                      {stats.length > 0 && (
                        <div className="flex flex-wrap gap-3 mt-3">
                          {stats.map((s) => (
                            <div key={s.label} className="flex items-center gap-1.5 text-xs">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                              <span className="text-white/60">{s.label}({s.count})</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Detection details table */}
                  {currentResult.objects && currentResult.objects.length > 0 && (
                    <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
                      <h3 className="text-sm font-semibold text-white/70 mb-3">检测详情</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-white/40 border-b border-white/[0.06]">
                              <th className="text-left py-2 px-3">标签</th>
                              <th className="text-left py-2 px-3">置信度</th>
                              {outputMode !== 'segment' && <th className="text-left py-2 px-3">位置</th>}
                              {outputMode !== 'detect' && <th className="text-left py-2 px-3">区域描述</th>}
                              <th className="text-left py-2 px-3">属性</th>
                            </tr>
                          </thead>
                          <tbody>
                            {currentResult.objects.map((obj, i) => (
                              <tr key={i} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                                <td className="py-2 px-3">
                                  <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: obj.color }} />
                                    <span className="text-white">{obj.label}</span>
                                  </span>
                                </td>
                                <td className="py-2 px-3">
                                  <span className="text-[#62FAD3]">{Math.round(obj.confidence * 100)}%</span>
                                </td>
                                {outputMode !== 'segment' && (
                                  <td className="py-2 px-3 text-white/50 text-xs">
                                    {obj.bbox ? `(${obj.bbox.x.toFixed(1)}%, ${obj.bbox.y.toFixed(1)}%) ${obj.bbox.width.toFixed(1)}%×${obj.bbox.height.toFixed(1)}%` : '-'}
                                  </td>
                                )}
                                {outputMode !== 'detect' && (
                                  <td className="py-2 px-3 text-white/50 text-xs max-w-[200px] truncate">
                                    {obj.segmentation_desc || '-'}
                                  </td>
                                )}
                                <td className="py-2 px-3 text-white/50 text-xs max-w-[150px] truncate">
                                  {obj.attributes || '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Alerts */}
                  {currentResult.alerts && currentResult.alerts.length > 0 && (
                    <div className="bg-[#FFB020]/10 border border-[#FFB020]/30 rounded-2xl p-5">
                      <h3 className="text-sm font-semibold text-[#FFB020] mb-2">告警信息</h3>
                      <ul className="space-y-1">
                        {currentResult.alerts.map((alert, i) => (
                          <li key={i} className="text-sm text-[#FFB020]/80">• {alert}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : null}
            </div>
          )}

          {/* Video report area */}
          {inputMode === 'video' && videoReport && (
            <div className="space-y-6">
              {/* Tab switcher */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setVideoTab('report')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${videoTab === 'report' ? 'bg-[#7C5CFF] text-white' : 'bg-white/[0.06] text-white/40 hover:text-white/60'}`}
                >
                  分析报告
                </button>
                <button
                  onClick={() => setVideoTab('frames')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${videoTab === 'frames' ? 'bg-[#7C5CFF] text-white' : 'bg-white/[0.06] text-white/40 hover:text-white/60'}`}
                >
                  关键帧 ({videoReport.summary.keyframe_count})
                </button>
              </div>

              {videoTab === 'report' && (
                <>
                  {/* Summary cards */}
                  <div className="grid grid-cols-5 gap-3">
                    <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-xl p-4 text-center">
                      <p className="text-2xl font-bold text-white">{videoReport.summary.total_frames}</p>
                      <p className="text-xs text-white/40 mt-1">总帧数</p>
                    </div>
                    <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-xl p-4 text-center">
                      <p className="text-2xl font-bold text-[#7C5CFF]">{videoReport.summary.keyframe_count}</p>
                      <p className="text-xs text-white/40 mt-1">关键帧</p>
                    </div>
                    <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-xl p-4 text-center">
                      <p className="text-2xl font-bold text-[#69E7FF]">{videoReport.summary.total_objects}</p>
                      <p className="text-xs text-white/40 mt-1">检测目标</p>
                    </div>
                    <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-xl p-4 text-center">
                      <p className="text-2xl font-bold text-[#FFB020]">{videoReport.summary.total_alerts}</p>
                      <p className="text-xs text-white/40 mt-1">告警</p>
                    </div>
                    <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-xl p-4 text-center">
                      <p className="text-2xl font-bold text-[#62FAD3]">{videoReport.summary.matched_labels.length}</p>
                      <p className="text-xs text-white/40 mt-1">匹配标签</p>
                    </div>
                  </div>

                  {/* Matched labels */}
                  {videoReport.summary.matched_labels.length > 0 && (
                    <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
                      <h3 className="text-sm font-semibold text-white/70 mb-3">匹配标签</h3>
                      <div className="flex flex-wrap gap-2">
                        {videoReport.summary.matched_labels.map((label) => {
                          const analysis = videoReport.label_analysis.find((a) => a.label === label);
                          return (
                            <span key={label} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7C5CFF]/20 border border-[#7C5CFF]/30 text-sm text-[#7C5CFF]">
                              {label}
                              {analysis && <span className="text-white/40 text-xs">({analysis.total_count})</span>}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Label analysis */}
                  {videoReport.label_analysis.length > 0 && (
                    <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
                      <h3 className="text-sm font-semibold text-white/70 mb-3">标签统计</h3>
                      <div className="space-y-3">
                        {videoReport.label_analysis.map((item) => (
                          <div key={item.label} className="flex items-center gap-3">
                            <span className="text-sm text-white w-20 shrink-0">{item.label}</span>
                            <div className="flex-1 h-6 bg-white/[0.04] rounded-full overflow-hidden relative">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#7C5CFF] to-[#69E7FF]"
                                style={{ width: `${Math.min(100, (item.total_count / videoReport.summary.total_objects) * 100)}%` }}
                              />
                            </div>
                            <span className="text-xs text-white/50 w-16 text-right shrink-0">{item.total_count} 次</span>
                            <span className="text-xs text-[#62FAD3] w-20 text-right shrink-0">置信度 {Math.round(item.avg_confidence * 100)}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Alerts summary */}
                  <div className={`rounded-2xl p-5 ${videoReport.alerts_summary[0] === '未发现异常告警' ? 'bg-[#62FAD3]/10 border border-[#62FAD3]/30' : 'bg-[#FFB020]/10 border border-[#FFB020]/30'}`}>
                    <h3 className={`text-sm font-semibold mb-2 ${videoReport.alerts_summary[0] === '未发现异常告警' ? 'text-[#62FAD3]' : 'text-[#FFB020]'}`}>告警汇总</h3>
                    <ul className="space-y-1">
                      {videoReport.alerts_summary.map((alert, i) => (
                        <li key={i} className={`text-sm ${videoReport.alerts_summary[0] === '未发现异常告警' ? 'text-[#62FAD3]/80' : 'text-[#FFB020]/80'}`}>• {alert}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Timeline */}
                  <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
                    <h3 className="text-sm font-semibold text-white/70 mb-3">时间轴</h3>
                    <div className="flex items-center gap-1 overflow-x-auto pb-2">
                      {videoReport.timeline.map((t) => {
                        const frameData = videoFrames[t.index];
                        const hasAlert = frameData && frameData.alerts.length > 0;
                        const isKey = t.is_keyframe;
                        let btnClass = '';
                        if (hasAlert) {
                          btnClass = 'bg-[#FF5757]/20 border-[#FF5757]/40 text-white hover:bg-[#FF5757]/30';
                        } else if (isKey) {
                          btnClass = 'bg-[#7C5CFF]/20 border-[#7C5CFF]/40 text-white hover:bg-[#7C5CFF]/30';
                        } else {
                          btnClass = 'bg-white/[0.04] border-white/[0.06] text-white/40 hover:text-white/60';
                        }
                        return (
                          <button
                            key={t.index}
                            onClick={() => { setCurrentFrameIdx(t.index); setVideoTab('frames'); }}
                            className={`shrink-0 w-12 h-12 rounded-lg flex flex-col items-center justify-center text-xs transition-all border ${btnClass}`}
                            title={`第${t.index + 1}帧 - ${t.scene_type}${t.matched_labels.length > 0 ? ` [${t.matched_labels.join(',')}]` : ''}${hasAlert ? ' ⚠ 告警' : ''}`}
                          >
                            <span className="font-medium">{t.timestamp}s</span>
                            {hasAlert && <span className="text-[10px] text-[#FF5757]">⚠</span>}
                            {!hasAlert && t.object_count > 0 && <span className="text-[10px] text-[#69E7FF]">{t.object_count}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Keyframe list */}
                  {videoReport.keyframes.length > 0 && (
                    <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
                      <h3 className="text-sm font-semibold text-white/70 mb-3">关键帧摘要</h3>
                      <div className="space-y-2">
                        {videoReport.keyframes.map((kf) => (
                          <div
                            key={kf.index}
                            className={`flex items-center gap-3 p-3 rounded-lg transition-all cursor-pointer ${
                              kf.alerts.length > 0
                                ? 'bg-[#FF5757]/10 hover:bg-[#FF5757]/15 border border-[#FF5757]/20'
                                : 'bg-white/[0.03] hover:bg-white/[0.06]'
                            }`}
                            onClick={() => { setCurrentFrameIdx(kf.index); setVideoTab('frames'); }}
                          >
                            <span className="text-xs text-white/30 w-10 shrink-0">{kf.timestamp}s</span>
                            <span className="text-xs text-white/50 w-20 shrink-0">{kf.scene_type}</span>
                            <span className={`text-sm flex-1 ${kf.alerts.length > 0 ? 'text-[#FF5757]' : 'text-white'}`}>{kf.keyframe_reason}</span>
                            <div className="flex gap-1 shrink-0">
                              {kf.matched_labels.map((l) => (
                                <span key={l} className="text-[10px] px-1.5 py-0.5 rounded bg-[#7C5CFF]/20 text-[#7C5CFF]">{l}</span>
                              ))}
                            </div>
                            {kf.alerts.length > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#FF5757]/20 text-[#FF5757]">⚠ {kf.alerts.length}告警</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {videoTab === 'frames' && videoFrames.length > 0 && (
                <>
                  {/* Frame navigation */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-2">
                    {videoFrames.map((f) => {
                      const hasAlert = f.alerts.length > 0;
                      const isKey = f.is_keyframe;
                      let btnClass = '';
                      if (hasAlert) {
                        btnClass = f.index === currentFrameIdx
                          ? 'bg-[#FF5757] text-white'
                          : 'bg-[#FF5757]/20 text-[#FF5757] hover:bg-[#FF5757]/30';
                      } else if (isKey) {
                        btnClass = f.index === currentFrameIdx
                          ? 'bg-[#7C5CFF] text-white'
                          : 'bg-[#7C5CFF]/20 text-[#7C5CFF] hover:bg-[#7C5CFF]/30';
                      } else {
                        btnClass = f.index === currentFrameIdx
                          ? 'bg-white/20 text-white'
                          : 'bg-white/[0.06] text-white/40 hover:text-white/60';
                      }
                      return (
                        <button
                          key={f.index}
                          onClick={() => setCurrentFrameIdx(f.index)}
                          className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${btnClass}`}
                        >
                          {f.timestamp}s
                          {hasAlert && ' ⚠'}
                          {isKey && !hasAlert && ' ★'}
                        </button>
                      );
                    })}
                  </div>

                  {(() => {
                    const frame = videoFrames[currentFrameIdx];
                    if (!frame) return null;
                    return (
                      <>
                        {/* Frame info */}
                        <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
                          <div className="grid grid-cols-4 gap-4 text-sm">
                            <div>
                              <span className="text-white/40">帧序号</span>
                              <p className="text-white font-medium mt-0.5">第 {frame.index + 1} 帧</p>
                            </div>
                            <div>
                              <span className="text-white/40">时间戳</span>
                              <p className="text-white font-medium mt-0.5">{frame.timestamp}s</p>
                            </div>
                            <div>
                              <span className="text-white/40">场景</span>
                              <p className="text-white font-medium mt-0.5">{frame.scene_type}</p>
                            </div>
                            <div>
                              <span className="text-white/40">关键帧</span>
                              <p className={`font-medium mt-0.5 ${
                                frame.alerts.length > 0 ? 'text-[#FF5757]' :
                                frame.is_keyframe ? 'text-[#7C5CFF]' : 'text-white/40'
                              }`}>
                                {frame.is_keyframe ? '是' : '否'} {frame.keyframe_reason}
                                {frame.alerts.length > 0 && ' ⚠ 告警'}
                              </p>
                            </div>
                          </div>
                          {frame.matched_labels.length > 0 && (
                            <div className="flex gap-2 mt-3">
                              {frame.matched_labels.map((l) => (
                                <span key={l} className="text-xs px-2 py-1 rounded bg-[#7C5CFF]/20 text-[#7C5CFF]">{l}</span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Frame image with bboxes */}
                        <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-4">
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-semibold text-white/70">
                              帧画面
                              {frame.objects.length > 0 && (
                                <span className="ml-2 text-[#62FAD3]">识别 {frame.objects.length} 个目标</span>
                              )}
                            </h3>
                            <button
                              onClick={() => { setZoomedImage(frame.base64); setZoomedObjects(frame.objects || null); }}
                              className="text-xs text-[#69E7FF] hover:underline"
                            >
                              放大查看
                            </button>
                          </div>
                          <div
                            className="relative cursor-zoom-in"
                            onDoubleClick={() => { setZoomedImage(frame.base64); setZoomedObjects(frame.objects || null); }}
                          >
                            <img
                              src={frame.base64}
                              alt={`帧${frame.index + 1}`}
                              className="w-full h-auto rounded-lg"
                            />
                            {renderBboxOverlay(frame.objects)}
                          </div>
                          {frame.objects.length > 0 && (
                            <div className="flex flex-wrap gap-3 mt-3">
                              {objectStats(frame.objects).map((s) => (
                                <div key={s.label} className="flex items-center gap-1.5 text-xs">
                                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                                  <span className="text-white/60">{s.label}({s.count})</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Frame objects table */}
                        {frame.objects.length > 0 && (
                          <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
                            <h3 className="text-sm font-semibold text-white/70 mb-3">检测详情</h3>
                            <div className="overflow-x-auto">
                              <table className="w-full text-sm">
                                <thead>
                                  <tr className="text-white/40 border-b border-white/[0.06]">
                                    <th className="text-left py-2 px-3">标签</th>
                                    <th className="text-left py-2 px-3">置信度</th>
                                    <th className="text-left py-2 px-3">位置</th>
                                    <th className="text-left py-2 px-3">属性</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {frame.objects.map((obj, i) => (
                                    <tr key={i} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                                      <td className="py-2 px-3">
                                        <span className="inline-flex items-center gap-1.5">
                                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: obj.color }} />
                                          <span className="text-white">{obj.label}</span>
                                        </span>
                                      </td>
                                      <td className="py-2 px-3">
                                        <span className="text-[#62FAD3]">{Math.round(obj.confidence * 100)}%</span>
                                      </td>
                                      <td className="py-2 px-3 text-white/50 text-xs">
                                        {obj.bbox ? `(${obj.bbox.x.toFixed(1)}%, ${obj.bbox.y.toFixed(1)}%)` : '-'}
                                      </td>
                                      <td className="py-2 px-3 text-white/50 text-xs max-w-[150px] truncate">
                                        {obj.attributes || '-'}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {/* Frame alerts */}
                        {frame.alerts.length > 0 && (
                          <div className="bg-[#FF5757]/10 border border-[#FF5757]/30 rounded-2xl p-5">
                            <h3 className="text-sm font-semibold text-[#FF5757] mb-2">⚠ 告警</h3>
                            <ul className="space-y-1">
                              {frame.alerts.map((alert, i) => (
                                <li key={i} className="text-sm text-[#FF5757]/80">• {alert}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </>
              )}
            </div>
          )}
        </div>

        {/* Right: Parameter sidebar */}
        <div className="w-80 shrink-0 space-y-4">
          {/* Scene selection */}
          <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
            <label className="text-sm text-white/50 mb-2 block">识别场景</label>
            <select
              value={selectedScene}
              onChange={(e) => handleSceneSelect(e.target.value)}
              className="w-full bg-white/[0.06] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/50"
            >
              <option value="">全部标签通用识别</option>
              {scenes.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            {selectedScene && (
              <p className="text-xs text-[#69E7FF] mt-1.5">已选择场景，自动加载对应标签</p>
            )}
          </div>

          {/* Detection threshold */}
          <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
            <label className="text-sm text-white/50 mb-2 block">检测阈值</label>
            <input
              type="range"
              min="0.1"
              max="0.99"
              step="0.01"
              value={threshold}
              onChange={(e) => setThreshold(parseFloat(e.target.value))}
              className="w-full accent-[#7C5CFF]"
            />
            <div className="flex justify-between text-xs text-white/30 mt-1">
              <span>宽松</span>
              <span className="text-white/60">{threshold.toFixed(2)}</span>
              <span>严格</span>
            </div>
          </div>

          {/* Label selection */}
          <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
            <label className="text-sm text-white/50 mb-3 block">
              识别标签
              <span className="text-white/30 ml-1">（已选 {selectedLabels.length}）</span>
            </label>
            <div className="space-y-3 max-h-60 overflow-y-auto">
              {Object.entries(groupedLabels).map(([category, catLabels]) => (
                <div key={category}>
                  <p className="text-xs text-white/30 mb-1.5">{category}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {catLabels.map((l) => {
                      const isSelected = selectedLabels.includes(l.name);
                      return (
                        <button
                          key={l.id}
                          onClick={() => toggleLabel(l.name)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                            isSelected
                              ? 'text-white shadow-sm'
                              : 'bg-white/[0.04] text-white/40 hover:text-white/60'
                          }`}
                          style={isSelected ? { backgroundColor: l.color } : undefined}
                        >
                          {l.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Output mode */}
          <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
            <label className="text-sm text-white/50 mb-3 block">输出格式</label>
            <div className="grid grid-cols-3 gap-2">
              {OUTPUT_MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setOutputMode(opt.value)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium transition-all text-center ${
                    outputMode === opt.value
                      ? 'bg-[#7C5CFF] text-white shadow-lg shadow-[#7C5CFF]/30'
                      : 'bg-white/[0.04] text-white/40 hover:text-white/60'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-white/25 mt-2 text-center">
              {OUTPUT_MODE_OPTIONS.find((o) => o.value === outputMode)?.desc}
            </p>
          </div>

          {/* Model selection */}
          <div className="bg-white/[0.04] backdrop-blur-md border border-white/[0.08] rounded-2xl p-5">
            <label className="text-sm text-white/50 mb-2 block">识别模型</label>
            <select
              value={selectedModelId}
              onChange={(e) => setSelectedModelId(e.target.value)}
              className="w-full bg-white/[0.06] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/50"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}{m.is_default ? ' (默认)' : ''}
                </option>
              ))}
            </select>
            <p className="text-xs text-white/25 mt-1.5">
              可在「模型配置」中管理模型和定价
            </p>
          </div>

          {/* Token usage from last detection */}
          {lastTokenUsage && (
            <div className="bg-white/[0.04] backdrop-blur-md border border-[#7C5CFF]/20 rounded-2xl p-5">
              <label className="text-sm text-white/50 mb-2 block">上次消耗</label>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-white/30">模型</span>
                  <span className="text-white/60">{lastTokenUsage.model_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/30">输入 Tokens</span>
                  <span className="text-[#69E7FF]">{lastTokenUsage.input_tokens?.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/30">输出 Tokens</span>
                  <span className="text-[#69E7FF]">{lastTokenUsage.output_tokens?.toLocaleString()}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-white/[0.06]">
                  <span className="text-white/30">总 Tokens</span>
                  <span className="text-[#69E7FF] font-medium">{lastTokenUsage.total_tokens?.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/30">输入成本</span>
                  <span className="text-[#FFB020]">¥{lastTokenUsage.input_cost?.toFixed(4)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/30">输出成本</span>
                  <span className="text-[#FFB020]">¥{lastTokenUsage.output_cost?.toFixed(4)}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-white/[0.06]">
                  <span className="text-white/30">总成本</span>
                  <span className="text-[#62FAD3] font-medium">¥{lastTokenUsage.total_cost?.toFixed(4)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Start detection button */}
          <button
            onClick={handleDetect}
            disabled={detecting || (inputMode === 'image' ? files.length === 0 : !videoFile && !streamUrl)}
            className="w-full py-3 rounded-xl font-semibold text-white transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            style={{
              background: detecting
                ? 'linear-gradient(135deg, #7C5CFF40, #69E7FF40)'
                : 'linear-gradient(135deg, #7C5CFF, #69E7FF)',
            }}
          >
            {detecting ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                检测中{detectingProgress ? ` - ${detectingProgress}` : '...'}
              </span>
            ) : inputMode === 'video' ? '开始视频检测' : '开始检测'}
          </button>
        </div>
      </div>

      {/* Zoom/lightbox modal */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-8"
          onClick={() => { setZoomedImage(null); setZoomedObjects(null); }}
        >
          <button
            onClick={() => { setZoomedImage(null); setZoomedObjects(null); }}
            className="absolute top-6 right-6 text-white/60 hover:text-white text-2xl z-10"
          >
            ✕
          </button>
          <div
            className="relative max-w-full max-h-full"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={zoomedImage}
              alt="放大查看"
              className="max-w-[90vw] max-h-[85vh] object-contain"
            />
            {/* Annotation overlay in zoomed view */}
            {zoomedObjects && zoomedObjects.length > 0 && outputMode !== 'segment' && (
              <div className="absolute inset-0 pointer-events-none">
                {zoomedObjects.map((obj, idx) => {
                  const { x, y, width, height } = obj.bbox || { x: 0, y: 0, width: 0, height: 0 };
                  if (width <= 0 || height <= 0) return null;
                  return (
                    <div key={idx} className="absolute" style={{ left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` }}>
                      <div
                        className="w-full h-full rounded-sm"
                        style={{
                          border: `2px solid ${obj.color}`,
                          boxShadow: `0 0 6px ${obj.color}60`,
                        }}
                      />
                      <div
                        className="absolute -top-7 left-0 px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap leading-tight"
                        style={{
                          backgroundColor: obj.color,
                          color: '#fff',
                          boxShadow: `0 1px 4px ${obj.color}60`,
                        }}
                      >
                        {obj.label} {Math.round(obj.confidence * 100)}%
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
