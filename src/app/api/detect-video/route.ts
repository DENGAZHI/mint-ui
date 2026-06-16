import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { writeFile, unlink, mkdir } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

export const maxDuration = 300;

interface ModelInfo {
  id: string;
  name: string;
  model_id: string;
  input_price_per_1k: number;
  output_price_per_1k: number;
}

const execFileAsync = promisify(execFile);

// 提取视频帧为 base64 图片数组
async function extractFrames(videoPath: string, intervalSeconds: number = 2, maxFrames: number = 30): Promise<string[]> {
  const outputDir = join(tmpdir(), `frames_${Date.now()}`);
  await mkdir(outputDir, { recursive: true });

  try {
    // 使用 ffmpeg 提取帧
    await execFileAsync('ffmpeg', [
      '-i', videoPath,
      '-vf', `fps=1/${intervalSeconds}`,
      '-frames:v', String(maxFrames),
      '-q:v', '2',
      join(outputDir, 'frame_%04d.jpg'),
    ], { timeout: 60000 });

    // 读取所有帧文件
    const { readdir, readFile } = await import('fs/promises');
    const files = (await readdir(outputDir)).filter(f => f.endsWith('.jpg')).sort();
    const frames: string[] = [];

    for (const file of files) {
      const data = await readFile(join(outputDir, file));
      frames.push(`data:image/jpeg;base64,${data.toString('base64')}`);
      // 清理帧文件
      await unlink(join(outputDir, file));
    }

    return frames;
  } catch (error) {
    console.error('[detect-video] ffmpeg 帧提取失败:', error);
    throw new Error('视频帧提取失败，请确认视频格式正确');
  } finally {
    // 清理输出目录
    try {
      const { rmdir } = await import('fs/promises');
      await rmdir(outputDir);
    } catch { /* ignore */ }
  }
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();

  try {
    const formData = await request.formData();
    const videoFile = formData.get('video') as File | null;
    const streamUrl = formData.get('stream_url') as string | null;
    const streamType = formData.get('stream_type') as string | null; // 'gb28181' | 'rtsp'
    const modelId = formData.get('model_id') as string | null;
    const labelNamesStr = formData.get('label_names') as string | null;
    const outputMode = (formData.get('output_mode') as string) || 'detect';
    const frameInterval = parseInt(formData.get('frame_interval') as string) || 2;
    const maxFrames = parseInt(formData.get('max_frames') as string) || 30;

    let frames: string[] = [];

    if (videoFile) {
      // 处理上传的视频文件
      const videoBuffer = Buffer.from(await videoFile.arrayBuffer());
      const videoPath = join(tmpdir(), `video_${Date.now()}_${videoFile.name}`);
      await writeFile(videoPath, videoBuffer);

      try {
        frames = await extractFrames(videoPath, frameInterval, maxFrames);
      } finally {
        await unlink(videoPath).catch(() => {});
      }
    } else if (streamUrl) {
      // 处理流地址（RTSP/GB28181）- 直接使用 ffmpeg 抓取帧
      try {
        const outputDir = join(tmpdir(), `stream_${Date.now()}`);
        await mkdir(outputDir, { recursive: true });

        await execFileAsync('ffmpeg', [
          '-i', streamUrl,
          '-frames:v', String(maxFrames),
          '-vf', `fps=1/${frameInterval}`,
          '-q:v', '2',
          '-timeout', '10000000',
          join(outputDir, 'frame_%04d.jpg'),
        ], { timeout: 30000 });

        const { readdir, readFile, rmdir } = await import('fs/promises');
        const files = (await readdir(outputDir)).filter(f => f.endsWith('.jpg')).sort();
        for (const file of files) {
          const data = await readFile(join(outputDir, file));
          frames.push(`data:image/jpeg;base64,${data.toString('base64')}`);
          await unlink(join(outputDir, file));
        }
        await rmdir(outputDir);
      } catch (error) {
        console.error('[detect-video] 流帧提取失败:', error);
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
        error: '未能从视频中提取到有效帧',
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

    const labelNames = labelNamesStr ? JSON.parse(labelNamesStr) : [];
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

    // 对每帧进行检测
    const results: Record<string, unknown>[] = [];
    let totalInputTokens = 0;
    let totalOutputTokens = 0;

    for (let i = 0; i < frames.length; i++) {
      try {
        const systemPrompt = `你是一个专业的AI视觉分析系统。请对给定的视频帧图像进行精确的目标检测和场景分析。
${targetLabels.length > 0 ? `请重点检测以下目标：${targetLabels.join('、')}` : ''}

输出格式要求（严格JSON）：
{
  "scene_type": "场景类型",
  "scene_description": "场景描述",
  "environment_description": "环境描述（光照、天气、时间等）",
  "objects": [
    {
      "label": "目标名称（中文）",
      "confidence": 0.95,
      "bbox": {"x": 5, "y": 10, "width": 30, "height": 40},
      "attributes": "属性描述"
    }
  ],
  "alerts": ["告警信息（如有）"]
}

bbox坐标要求：使用百分比坐标(0-100)，表示目标在图像中的位置和大小。`;

        const messages = [
          { role: 'system' as const, content: systemPrompt },
          {
            role: 'user' as const,
            content: [
              { type: 'image_url' as const, image_url: { url: frames[i], detail: 'high' as const } },
              { type: 'text' as const, text: `这是视频第${i + 1}帧（共${frames.length}帧），请进行检测分析。${outputMode === 'segment' ? '请同时描述目标分割区域。' : outputMode === 'detect_segment' ? '请同时检测目标并描述分割区域。' : ''}` },
            ],
          },
        ];

        const response = await llm.invoke(messages, {
          model: llmModelId,
          temperature: 0.3,
        });

        const content = response.content || '';

        // 估算 token
        let estimatedInput = 0;
        for (const msg of messages) {
          if (typeof msg.content === 'string') {
            const chineseChars = (msg.content.match(/[\u4e00-\u9fff]/g) || []).length;
            const englishWords = (msg.content.match(/[a-zA-Z]+/g) || []).length;
            estimatedInput += Math.ceil(chineseChars * 1.5 + englishWords * 1.3);
          } else if (Array.isArray(msg.content)) {
            for (const part of msg.content) {
              if (part.type === 'text' && part.text) {
                const cc = (part.text.match(/[\u4e00-\u9fff]/g) || []).length;
                const ew = (part.text.match(/[a-zA-Z]+/g) || []).length;
                estimatedInput += Math.ceil(cc * 1.5 + ew * 1.3);
              } else if (part.type === 'image_url' && part.image_url?.url) {
                const base64Part = part.image_url.url.split(',')[1] || '';
                const approxBytes = base64Part.length * 0.75;
                const approxPixels = approxBytes * 10;
                const tiles = Math.max(1, Math.ceil(Math.sqrt(approxPixels) / 512) ** 2);
                estimatedInput += tiles * 85 + 170;
              }
            }
          }
        }
        totalInputTokens += estimatedInput;
        const chineseOut = (content.match(/[\u4e00-\u9fff]/g) || []).length;
        const englishOut = (content.match(/[a-zA-Z]+/g) || []).length;
        totalOutputTokens += Math.ceil(chineseOut * 1.5 + englishOut * 1.3);

        // 解析结果
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        let parsed: Record<string, unknown> | null = null;
        if (jsonMatch) {
          try { parsed = JSON.parse(jsonMatch[0]); } catch { /* ignore */ }
        }

        const resultItem = {
          index: i,
          original_image: frames[i],
          detection_result: parsed || { scene_type: '未知', scene_description: content, objects: [], alerts: [] },
        };
        results.push(resultItem);

        // 保存到 results 表
        await supabase.from('results').insert({
          task_id: taskId,
          result_type: outputMode,
          frame_index: i,
          original_image: null, // 不保存大图
          detection_result: resultItem.detection_result,
        });
      } catch (err) {
        console.error(`[detect-video] 第${i + 1}帧检测失败:`, err);
        results.push({
          index: i,
          original_image: frames[i],
          detection_result: { scene_type: '检测失败', scene_description: '帧处理出错', objects: [], alerts: [] },
        });
      }
    }

    // 更新任务状态
    await supabase.from('tasks').update({ status: 'completed' }).eq('id', taskId);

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
        results,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '视频检测失败';
    console.error('[detect-video] 错误:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
