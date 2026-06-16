import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { writeFile, unlink, mkdir, readdir, readFile } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

// 视频文件可能较大，需要较长的处理时间
export const maxDuration = 300;

interface ModelInfo {
  id: string;
  name: string;
  model_id: string;
  input_price_per_1k: number;
  output_price_per_1k: number;
}

const execFileAsync = promisify(execFile);

// Token 估算
function estimateTokens(text: string): number {
  const chineseChars = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const englishWords = (text.match(/[a-zA-Z]+/g) || []).length;
  const numbers = (text.match(/\d+/g) || []).length;
  return Math.ceil(chineseChars * 1.5 + englishWords * 1.3 + numbers * 0.5);
}

function estimateImageTokens(base64: string): number {
  const base64Part = base64.split(',')[1] || base64;
  const approxBytes = base64Part.length * 0.75;
  const approxPixels = approxBytes * 10;
  const tiles = Math.max(1, Math.ceil(Math.sqrt(approxPixels) / 512) ** 2);
  return tiles * 85 + 170;
}

// 使用 ffmpeg 提取视频帧，返回帧文件路径和 base64
interface ExtractedFrame {
  index: number;
  timestamp: number;
  filePath: string;
  base64: string;
}

async function extractFrames(
  videoPath: string,
  intervalSeconds: number = 2,
  maxFrames: number = 30
): Promise<ExtractedFrame[]> {
  const outputDir = join(tmpdir(), `frames_${Date.now()}`);
  await mkdir(outputDir, { recursive: true });

  try {
    // 获取视频时长
    let duration = 0;
    try {
      const { stdout } = await execFileAsync('ffprobe', [
        '-v', 'error',
        '-show_entries', 'format=duration',
        '-of', 'default=noprint_wrappers=1:nokey=1',
        videoPath,
      ], { timeout: 10000 });
      duration = parseFloat(stdout.trim()) || 0;
    } catch {
      // 无法获取时长，继续处理
    }

    // 计算实际帧间隔
    const actualInterval = duration > 0
      ? Math.max(intervalSeconds, duration / maxFrames)
      : intervalSeconds;

    // 使用 ffmpeg 提取帧
    await execFileAsync('ffmpeg', [
      '-i', videoPath,
      '-vf', `fps=1/${actualInterval}`,
      '-frames:v', String(maxFrames),
      '-q:v', '2',
      '-y',
      join(outputDir, 'frame_%04d.jpg'),
    ], { timeout: 120000 });

    // 读取所有帧文件
    const files = (await readdir(outputDir)).filter(f => f.endsWith('.jpg')).sort();
    const frames: ExtractedFrame[] = [];

    for (let i = 0; i < files.length; i++) {
      const filePath = join(outputDir, files[i]);
      const data = await readFile(filePath);
      const base64 = `data:image/jpeg;base64,${data.toString('base64')}`;
      frames.push({
        index: i,
        timestamp: Math.round(i * actualInterval * 10) / 10,
        filePath,
        base64,
      });
    }

    return frames;
  } catch (error) {
    console.error('[detect-video] ffmpeg 帧提取失败:', error);
    throw new Error('视频帧提取失败，请确认视频格式正确且未损坏');
  }
}

// 清理临时文件
async function cleanupFrames(frames: ExtractedFrame[]) {
  if (frames.length === 0) return;
  const dir = join(frames[0].filePath, '..');
  for (const frame of frames) {
    try { await unlink(frame.filePath); } catch { /* ignore */ }
  }
  try {
    const { rm } = await import('fs/promises');
    await rm(dir, { recursive: true, force: true });
  } catch { /* ignore */ }
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();

  try {
    const contentType = request.headers.get('content-type') || '';
    console.log('[detect-video] 收到视频检测请求, content-type:', contentType);

    // 支持两种请求格式：JSON 和 multipart/form-data
    let videoFile: File | null = null;
    let videoFilePath: string | null = null;
    let streamUrl: string | null = null;
    let streamType: string | null = null;
    let modelId: string | null = null;
    let labelNames: string[] = [];
    let outputMode = 'detect';
    let frameInterval = 2;
    let maxFrames = 20;

    if (contentType.includes('application/json')) {
      // JSON 格式请求（第二步：用文件路径触发检测）
      const body = await request.json();
      videoFilePath = body.video_file_path || null;
      streamUrl = body.stream_url || null;
      streamType = body.stream_type || null;
      modelId = body.model_id || null;
      labelNames = Array.isArray(body.label_names) ? body.label_names : [];
      outputMode = body.output_mode || 'detect';
      frameInterval = parseInt(body.frame_interval) || 2;
      maxFrames = Math.min(parseInt(body.max_frames) || 20, 30);
      console.log('[detect-video] JSON请求, videoFilePath:', videoFilePath || 'null', 'streamUrl:', streamUrl || 'null');
    } else {
      // multipart/form-data 格式请求（直接上传视频文件）
      const formData = await request.formData();
      console.log('[detect-video] formData 解析成功');
      videoFile = formData.get('video') as File | null;
      videoFilePath = formData.get('video_file_path') as string | null;
      streamUrl = formData.get('stream_url') as string | null;
      streamType = formData.get('stream_type') as string | null;
      modelId = formData.get('model_id') as string | null;
      const labelNamesStr = formData.get('label_names') as string | null;
      labelNames = labelNamesStr ? JSON.parse(labelNamesStr) : [];
      outputMode = (formData.get('output_mode') as string) || 'detect';
      frameInterval = parseInt(formData.get('frame_interval') as string) || 2;
      maxFrames = Math.min(parseInt(formData.get('max_frames') as string) || 20, 30);
      console.log('[detect-video] videoFile:', videoFile ? `${videoFile.name} (${videoFile.size} bytes)` : 'null');
      console.log('[detect-video] videoFilePath:', videoFilePath || 'null');
    }

    let frames: ExtractedFrame[] = [];
    let videoPath = '';

    if (videoFile) {
      // 处理上传的视频文件 - 保存到临时文件
      const videoBuffer = Buffer.from(await videoFile.arrayBuffer());
      videoPath = join(tmpdir(), `video_${Date.now()}_${videoFile.name}`);
      await writeFile(videoPath, videoBuffer);
      console.log('[detect-video] 视频文件已保存:', videoPath, '大小:', videoBuffer.length);

      try {
        console.log('[detect-video] 开始提取帧, 间隔:', frameInterval, '最大帧数:', maxFrames);
        frames = await extractFrames(videoPath, frameInterval, maxFrames);
        console.log('[detect-video] 帧提取完成, 帧数:', frames.length);
      } finally {
        await unlink(videoPath).catch(() => {});
      }
    } else if (videoFilePath) {
      // 使用已上传的视频文件路径
      console.log('[detect-video] 使用已上传的视频:', videoFilePath);
      try {
        console.log('[detect-video] 开始提取帧, 间隔:', frameInterval, '最大帧数:', maxFrames);
        frames = await extractFrames(videoFilePath, frameInterval, maxFrames);
        console.log('[detect-video] 帧提取完成, 帧数:', frames.length);
      } finally {
        await unlink(videoFilePath).catch(() => {});
      }
    } else if (streamUrl) {
      // 处理流地址
      const outputDir = join(tmpdir(), `stream_${Date.now()}`);
      await mkdir(outputDir, { recursive: true });

      try {
        await execFileAsync('ffmpeg', [
          '-i', streamUrl,
          '-frames:v', String(maxFrames),
          '-vf', `fps=1/${frameInterval}`,
          '-q:v', '2',
          '-y',
          join(outputDir, 'frame_%04d.jpg'),
        ], { timeout: 30000 });

        const files = (await readdir(outputDir)).filter(f => f.endsWith('.jpg')).sort();
        for (let i = 0; i < files.length; i++) {
          const filePath = join(outputDir, files[i]);
          const data = await readFile(filePath);
          frames.push({
            index: i,
            timestamp: Math.round(i * frameInterval * 10) / 10,
            filePath,
            base64: `data:image/jpeg;base64,${data.toString('base64')}`,
          });
        }
      } catch {
        return NextResponse.json({
          success: false,
          error: '视频流连接失败，请确认地址正确且可访问',
        }, { status: 400 });
      }
    } else {
      return NextResponse.json({
        success: false,
        error: '请上传视频文件或提供视频流地址',
      }, { status: 400 });
    }

    if (frames.length === 0) {
      return NextResponse.json({
        success: false,
        error: '未能从视频中提取到有效帧，请确认视频格式正确',
      }, { status: 400 });
    }

    // 获取模型配置
    let selectedModel: ModelInfo | null = null;
    let llmModelId = 'doubao-seed-2-0-pro-260215';

    if (modelId) {
      const { data: modelData } = await supabase
        .from('models')
        .select('id, name, model_id, input_price_per_1k, output_price_per_1k')
        .eq('id', modelId)
        .eq('is_enabled', true)
        .maybeSingle();
      if (modelData) {
        selectedModel = modelData as unknown as ModelInfo;
        llmModelId = selectedModel.model_id;
      }
    }

    if (!selectedModel) {
      const { data: defaultModel } = await supabase
        .from('models')
        .select('id, name, model_id, input_price_per_1k, output_price_per_1k')
        .eq('is_default', true)
        .eq('is_enabled', true)
        .maybeSingle();
      if (defaultModel) {
        selectedModel = defaultModel as unknown as ModelInfo;
        llmModelId = selectedModel.model_id;
      }
    }

    // 动态导入 LLMClient
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sdk = await import('coze-coding-dev-sdk' as any);
    const LLMClient = sdk.LLMClient;
    const llm = new LLMClient();

    const targetLabels = labelNames.length > 0 ? labelNames : ['人员', '车辆', '物体', '异常行为'];

    // 创建任务记录
    const taskId = crypto.randomUUID();
    await supabase.from('tasks').insert({
      id: taskId,
      task_type: 'video_detect',
      status: 'running',
      stream_url: streamUrl || `视频文件 (${frames.length} 帧)`,
      frame_interval: frameInterval,
    });

    // ====== 两阶段检测 ======
    // 第一阶段：对每帧做快速检测，提取关键帧
    // 第二阶段：对关键帧做深度分析，生成报告

    interface FrameDetection {
      index: number;
      timestamp: number;
      base64: string;
      scene_type: string;
      scene_description: string;
      objects: Array<{
        label: string;
        confidence: number;
        bbox: { x: number; y: number; width: number; height: number };
        attributes?: string;
      }>;
      alerts: string[];
      matched_labels: string[];
      is_keyframe: boolean;
      keyframe_reason: string;
    }

    const frameResults: FrameDetection[] = [];
    let totalInputTokens = 0;
    let totalOutputTokens = 0;

    // 阶段1: 逐帧检测 + 关键帧筛选
    for (let i = 0; i < frames.length; i++) {
      try {
        const systemPrompt = `你是 SAIDA 算法调度平台的视觉识别引擎，正在分析视频帧。

## 仅限检测以下标签目标（不要识别、描述或分析任何不在此列表中的目标）
${targetLabels.join('、')}

## 输出要求（严格遵守）
1. **只检测上述列出的标签目标**，不要识别或描述其他任何目标
2. 如果没有检测到任何匹配目标，objects 返回空数组
3. 不要对非标签目标产生告警，alerts 仅用于标签目标的异常情况
4. scene_type 和 scene_description 应简短描述，与标签无关时填写"未识别到目标"

## 输出格式（严格JSON，不要包含其他文字）
{
  "scene_type": "场景类型",
  "scene_description": "场景描述",
  "objects": [
    {
      "label": "标签名称（必须是上述标签之一）",
      "confidence": 0.95,
      "bbox": {"x": 5, "y": 10, "width": 30, "height": 40},
      "attributes": "目标属性描述"
    }
  ],
  "alerts": ["告警信息（仅限标签目标的异常）"],
  "is_keyframe": true,
  "keyframe_reason": "关键帧原因"
}

重要说明：
- bbox使用百分比坐标(0-100)，表示目标在图像中的相对位置和大小
- is_keyframe: 如果该帧有明确检测到标签目标物体、出现异常/告警、或与前后帧场景明显不同，设为true
- keyframe_reason: 简短说明为什么这是（或不是）关键帧
- 如果没有检测到任何匹配目标，objects可以为空数组`;

        const messages = [
          { role: 'system' as const, content: systemPrompt },
          {
            role: 'user' as const,
            content: [
              { type: 'image_url' as const, image_url: { url: frames[i].base64, detail: 'low' as const } },
              { type: 'text' as const, text: `这是视频第${i + 1}帧（共${frames.length}帧，时间戳: ${frames[i].timestamp}秒），请检测分析。` },
            ],
          },
        ];

        const response = await llm.invoke(messages, {
          model: llmModelId,
          temperature: 0.2,
        });

        const content = response.content || '';

        // 估算 tokens
        for (const msg of messages) {
          if (typeof msg.content === 'string') {
            totalInputTokens += estimateTokens(msg.content);
          } else if (Array.isArray(msg.content)) {
            for (const part of msg.content) {
              if (part.type === 'text' && part.text) {
                totalInputTokens += estimateTokens(part.text);
              } else if (part.type === 'image_url' && part.image_url?.url) {
                totalInputTokens += estimateImageTokens(part.image_url.url);
              }
            }
          }
        }
        totalOutputTokens += estimateTokens(content);

        // 解析结果
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        let parsed: Record<string, unknown> | null = null;
        if (jsonMatch) {
          try { parsed = JSON.parse(jsonMatch[0]); } catch { /* ignore */ }
        }

        const objects = (parsed?.objects as Array<{ label: string; confidence: number; bbox: { x: number; y: number; width: number; height: number }; attributes?: string }>) || [];
        const alerts = (parsed?.alerts as string[]) || [];
        const isKeyframe = (parsed?.is_keyframe as boolean) ?? (objects.length > 0 || alerts.length > 0);
        const keyframeReason = (parsed?.keyframe_reason as string) || (objects.length > 0 ? `检测到${objects.length}个目标` : '普通帧');

        // 匹配标签
        const matchedLabels = objects
          .map(o => o.label)
          .filter(label => {
            // 精确匹配或模糊匹配
            return targetLabels.some((tl: string) =>
              label.includes(tl) || tl.includes(label) ||
              // 同义词匹配
              (tl === '人员' && (label.includes('人') || label.includes('行者'))) ||
              (tl === '车辆' && (label.includes('车') || label.includes('卡车') || label.includes('摩托')))
            );
          });
        // 也把精确命中的标签加上
        for (const tl of targetLabels) {
          if (objects.some(o => o.label === tl || o.label.includes(tl) || tl.includes(o.label))) {
            if (!matchedLabels.includes(tl)) matchedLabels.push(tl);
          }
        }

        const frameResult: FrameDetection = {
          index: i,
          timestamp: frames[i].timestamp,
          base64: frames[i].base64,
          scene_type: (parsed?.scene_type as string) || '未知',
          scene_description: (parsed?.scene_description as string) || '',
          objects,
          alerts,
          matched_labels: [...new Set(matchedLabels)],
          is_keyframe: isKeyframe,
          keyframe_reason: keyframeReason,
        };

        frameResults.push(frameResult);

        // 保存到 results 表
        await supabase.from('results').insert({
          task_id: taskId,
          result_type: outputMode,
          frame_index: i,
          original_image: null,
          detection_result: {
            scene_type: frameResult.scene_type,
            scene_description: frameResult.scene_description,
            objects: frameResult.objects,
            alerts: frameResult.alerts,
            matched_labels: frameResult.matched_labels,
            is_keyframe: frameResult.is_keyframe,
            keyframe_reason: frameResult.keyframe_reason,
            timestamp: frameResult.timestamp,
          },
        });
      } catch (err) {
        console.error(`[detect-video] 第${i + 1}帧检测失败:`, err);
        frameResults.push({
          index: i,
          timestamp: frames[i].timestamp,
          base64: frames[i].base64,
          scene_type: '检测失败',
          scene_description: '帧处理出错',
          objects: [],
          alerts: [],
          matched_labels: [],
          is_keyframe: false,
          keyframe_reason: '检测失败',
        });
      }
    }

    // 阶段2: 生成综合分析报告
    const keyframes = frameResults.filter(f => f.is_keyframe);
    const allObjects = frameResults.flatMap(f => f.objects);
    const allAlerts = frameResults.flatMap(f => f.alerts);
    const allMatchedLabels = [...new Set(frameResults.flatMap(f => f.matched_labels))];
    const sceneTypes = [...new Set(frameResults.map(f => f.scene_type))];

    // 按标签统计
    const labelStats: Record<string, { count: number; frames: number[]; confidence: number[] }> = {};
    for (const frame of frameResults) {
      for (const obj of frame.objects) {
        if (!labelStats[obj.label]) {
          labelStats[obj.label] = { count: 0, frames: [], confidence: [] };
        }
        labelStats[obj.label].count++;
        labelStats[obj.label].frames.push(frame.index);
        labelStats[obj.label].confidence.push(obj.confidence);
      }
    }

    const report = {
      summary: {
        total_frames: frames.length,
        keyframe_count: keyframes.length,
        total_objects: allObjects.length,
        total_alerts: allAlerts.length,
        scene_types: sceneTypes,
        matched_labels: allMatchedLabels,
      },
      label_analysis: Object.entries(labelStats).map(([label, data]) => ({
        label,
        total_count: data.count,
        frame_indices: data.frames,
        avg_confidence: data.confidence.length > 0
          ? Math.round((data.confidence.reduce((a, b) => a + b, 0) / data.confidence.length) * 100) / 100
          : 0,
        max_confidence: data.confidence.length > 0 ? Math.max(...data.confidence) : 0,
      })).sort((a, b) => b.total_count - a.total_count),
      keyframes: keyframes.map(kf => ({
        index: kf.index,
        timestamp: kf.timestamp,
        scene_type: kf.scene_type,
        keyframe_reason: kf.keyframe_reason,
        matched_labels: kf.matched_labels,
        object_count: kf.objects.length,
        alerts: kf.alerts,
      })),
      alerts_summary: allAlerts.length > 0 ? allAlerts : ['未发现异常告警'],
      timeline: frameResults.map(f => ({
        index: f.index,
        timestamp: f.timestamp,
        scene_type: f.scene_type,
        is_keyframe: f.is_keyframe,
        object_count: f.objects.length,
        matched_labels: f.matched_labels,
      })),
    };

    // 更新任务状态
    await supabase.from('tasks').update({
      status: 'completed',
      result_count: frameResults.length,
    }).eq('id', taskId);

    // 记录 token 使用量
    if (selectedModel && (totalInputTokens > 0 || totalOutputTokens > 0)) {
      const inputPrice = Number(selectedModel.input_price_per_1k) || 0;
      const outputPrice = Number(selectedModel.output_price_per_1k) || 0;
      const inputCost = (totalInputTokens / 1000) * inputPrice;
      const outputCost = (totalOutputTokens / 1000) * outputPrice;
      await supabase.from('token_usage').insert({
        task_id: taskId,
        model_id: selectedModel.id,
        model_name: selectedModel.name,
        input_tokens: totalInputTokens,
        output_tokens: totalOutputTokens,
        total_tokens: totalInputTokens + totalOutputTokens,
        input_cost: inputCost,
        output_cost: outputCost,
        total_cost: inputCost + outputCost,
        image_count: frames.length,
        labels_used: targetLabels,
        output_mode: outputMode,
      });
    }

    // 清理临时帧文件
    await cleanupFrames(frames);

    return NextResponse.json({
      success: true,
      data: {
        task_id: taskId,
        model: selectedModel ? { id: selectedModel.id, name: selectedModel.name, model_id: selectedModel.model_id } : null,
        labels_used: targetLabels,
        output_mode: outputMode,
        token_usage: {
          input_tokens: totalInputTokens,
          output_tokens: totalOutputTokens,
          total_tokens: totalInputTokens + totalOutputTokens,
          input_cost: selectedModel ? (totalInputTokens / 1000) * (Number(selectedModel.input_price_per_1k) || 0) : 0,
          output_cost: selectedModel ? (totalOutputTokens / 1000) * (Number(selectedModel.output_price_per_1k) || 0) : 0,
          total_cost: selectedModel ? (totalInputTokens / 1000) * (Number(selectedModel.input_price_per_1k) || 0) + (totalOutputTokens / 1000) * (Number(selectedModel.output_price_per_1k) || 0) : 0,
        },
        frame_count: frames.length,
        frames: frameResults.map(f => ({
          index: f.index,
          timestamp: f.timestamp,
          base64: f.base64,
          scene_type: f.scene_type,
          scene_description: f.scene_description,
          objects: f.objects,
          alerts: f.alerts,
          matched_labels: f.matched_labels,
          is_keyframe: f.is_keyframe,
          keyframe_reason: f.keyframe_reason,
        })),
        report,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '视频检测失败';
    console.error('[detect-video] 错误:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
