import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

// Token 估算
function estimateTokens(text: string): number {
  if (!text) return 0;
  const chineseChars = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const englishWords = (text.match(/[a-zA-Z]+/g) || []).length;
  const otherChars = text.length - chineseChars - (text.match(/[a-zA-Z]+/g) || []).join('').length;
  return Math.ceil(chineseChars * 1.5 + englishWords * 1.3 + otherChars * 0.5);
}

function estimateImageTokens(base64: string): number {
  const base64Part = base64.split(',')[1] || base64;
  const approxBytes = base64Part.length * 0.75;
  const approxPixels = approxBytes * 10;
  const tiles = Math.max(1, Math.ceil(Math.sqrt(approxPixels) / 512) ** 2);
  return tiles * 85 + 170;
}

interface LabelItem {
  id: string;
  name: string;
  description: string;
  category: string;
  color: string;
  is_enabled: boolean;
}

interface FrameInput {
  base64: string;
  timestamp: number;
}

interface ModelConfig {
  id: string;
  name: string;
  model_id: string;
  provider: string;
  input_price_per_1k: number;
  output_price_per_1k: number;
}

type OutputMode = 'detect' | 'segment' | 'detect_segment';

interface DetectionObject {
  label: string;
  confidence: number;
  bbox: { x: number; y: number; width: number; height: number };
  segmentation_desc?: string;
  attributes?: string;
  color: string;
}

interface FrameResult {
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

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();
  const { LLMClient, Config, HeaderUtils } = await import('coze-coding-dev-sdk');
  const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);

  try {
    const body = await request.json();
    const frames: FrameInput[] = body.frames || [];
    const labelNames: string[] = body.label_names || [];
    const modelId: string | undefined = body.model_id;
    const outputMode: OutputMode = body.output_mode || 'detect';
    const threshold: number = body.threshold || 0.5;

    if (frames.length === 0) {
      return NextResponse.json({ success: false, error: '没有可提取的视频帧' }, { status: 400 });
    }

    // 1. 获取模型配置
    let selectedModel: ModelConfig | null = null;
    if (modelId) {
      const { data: modelData } = await supabase.from('models').select('*').eq('id', modelId).single();
      if (modelData) selectedModel = modelData as ModelConfig;
    }
    if (!selectedModel) {
      const { data: defaultModel } = await supabase.from('models').select('*').eq('is_default', true).eq('is_enabled', true).single();
      if (defaultModel) selectedModel = defaultModel as ModelConfig;
    }
    if (!selectedModel) {
      const { data: firstModel } = await supabase.from('models').select('*').eq('is_enabled', true).order('created_at', { ascending: true }).limit(1).single();
      if (firstModel) selectedModel = firstModel as ModelConfig;
    }
    const llmModelId = selectedModel?.model_id || 'doubao-seed-2-0-pro-260215';

    // 2. 获取标签
    let labels: LabelItem[] = [];
    if (labelNames.length > 0) {
      const { data } = await supabase.from('labels').select('*').in('name', labelNames).eq('is_enabled', true);
      labels = (data || []) as LabelItem[];
    } else {
      const { data } = await supabase.from('labels').select('*').eq('is_enabled', true).order('category', { ascending: true });
      labels = (data || []) as LabelItem[];
    }

    const targetLabelNames = labels.map((l) => l.name);
    if (targetLabelNames.length === 0) {
      return NextResponse.json({ success: false, error: '没有可用的识别标签' }, { status: 400 });
    }

    const labelColorMap: Record<string, string> = {};
    for (const label of labels) {
      labelColorMap[label.name] = label.color;
    }

    // 3. 构建 prompt
    const labelList = labels.map((l) => `  - "${l.name}": ${l.description}`).join('\n');

    const modeInstructions: Record<OutputMode, string> = {
      detect: `## 分析模式：目标检测\n对每个识别到的目标，提供矩形边界框(bbox)定位。`,
      segment: `## 分析模式：语义分割\n对每个识别到的目标，用文字详细描述其在图片中的区域位置、轮廓形状和覆盖范围（segmentation_desc字段），不需要提供bbox。`,
      detect_segment: `## 分析模式：检测+分割\n对每个识别到的目标，同时提供矩形边界框(bbox)定位和区域分割描述(segmentation_desc)。`,
    };

    const bboxInstruction = outputMode !== 'segment' ? `
### bbox 坐标规则（极其重要）
- bbox 必须使用**图片的百分比坐标**，值为 0~100
- x: 目标左上角在图片宽度方向的百分比位置
- y: 目标左上角在图片高度方向的百分比位置
- width: 目标宽度占图片总宽度的百分比
- height: 目标高度占图片总高度的百分比
- 务必仔细估算位置，不要随意填写 0,0,0,0` : '';

    const segDescInstruction = outputMode !== 'detect' ? `
### segmentation_desc 规则
- 用文字描述目标在图片中的精确区域位置、轮廓形状` : '';

    const objectsFormat = outputMode === 'detect'
      ? `"label": "标签名", "confidence": 0.95, "bbox": { "x": 10, "y": 20, "width": 30, "height": 40 }, "attributes": "描述"`
      : outputMode === 'segment'
        ? `"label": "标签名", "confidence": 0.95, "segmentation_desc": "区域描述", "attributes": "描述"`
        : `"label": "标签名", "confidence": 0.95, "bbox": { "x": 10, "y": 20, "width": 30, "height": 40 }, "segmentation_desc": "区域描述", "attributes": "描述"`;

    const systemPrompt = `你是 SAIDA 算法调度平台的视觉识别引擎。你需要根据以下标签体系识别图片中的目标。

## 可识别标签（仅限这些标签，不要识别其他任何目标）
${labelList}

${modeInstructions[outputMode]}

## 输出要求（严格遵守）
1. **只识别上述标签体系中列出的目标**，不要识别、描述或分析任何不在标签体系中的目标或场景
2. 如果图片中没有匹配到任何可识别标签的目标，objects 返回空数组，scene_type 填写"未识别到目标"，scene_description 填写"未检测到指定标签目标"
3. 不要对非标签目标产生告警，alerts 仅用于标签体系内目标的异常情况
4. scene_type 和 scene_description 应围绕标签体系相关场景描述，如果与标签无关则简短填写
5. 每个目标需提供：标签名称(label)、置信度(confidence, 0~1)、属性描述(attributes)
${bboxInstruction}${segDescInstruction}

## 输出格式（严格 JSON，不要输出其他内容）
{
  "scene_type": "场景类型",
  "scene_description": "场景描述",
  "objects": [{ ${objectsFormat} }],
  "alerts": ["告警信息（仅限标签体系内目标的异常）"]
}`;

    const userPrompt = outputMode === 'segment'
      ? '请仔细识别这张图片中的所有目标，对每个目标描述其在图片中的区域位置和轮廓形状，严格按照标签体系和输出格式要求输出。'
      : outputMode === 'detect'
        ? '请仔细识别这张图片中的所有目标，为每个目标标注精确的边界框位置，严格按照标签体系和输出格式要求输出。'
        : '请仔细识别这张图片中的所有目标，为每个目标同时标注边界框位置和区域分割描述，严格按照标签体系和输出格式要求输出。';

    // 4. 逐帧检测
    const config = new Config();
    const llm = new LLMClient(config, customHeaders);

    const frameResults: FrameResult[] = [];
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let prevSceneType = '';
    let prevObjectCount = 0;
    let prevLabelSet = '';

    for (let i = 0; i < frames.length; i++) {
      const frame = frames[i];
      let base64Data = frame.base64;

      // Ensure base64 has data URI prefix
      if (!base64Data.startsWith('data:')) {
        base64Data = `data:image/jpeg;base64,${base64Data}`;
      }

      try {
        const messages = [
          { role: 'system' as const, content: systemPrompt },
          {
            role: 'user' as const,
            content: [
              { type: 'image_url' as const, image_url: { url: base64Data, detail: 'high' as const } },
              { type: 'text' as const, text: userPrompt },
            ],
          },
        ];

        const response = await llm.invoke(messages, {
          model: llmModelId,
          temperature: 0.3,
        });

        const content = response.content || '';

        // Token 估算
        const usage = (response as unknown as Record<string, unknown>).usage as { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | undefined;
        if (usage && (usage.prompt_tokens || usage.completion_tokens)) {
          totalInputTokens += usage.prompt_tokens || 0;
          totalOutputTokens += usage.completion_tokens || 0;
        } else {
          let estimatedInput = 0;
          for (const msg of messages) {
            if (typeof msg.content === 'string') {
              estimatedInput += estimateTokens(msg.content);
            } else if (Array.isArray(msg.content)) {
              for (const part of msg.content) {
                if (part.type === 'text' && part.text) estimatedInput += estimateTokens(part.text);
                else if (part.type === 'image_url' && part.image_url?.url) {
                  const b64 = part.image_url.url;
                  if (b64.startsWith('data:')) {
                    estimatedInput += estimateImageTokens(b64.split(',')[1] || '');
                  } else {
                    estimatedInput += 1000;
                  }
                }
              }
            }
          }
          totalInputTokens += estimatedInput;
          totalOutputTokens += estimateTokens(content);
        }

        // 解析 JSON
        let parsed: {
          scene_type?: string;
          scene_description?: string;
          objects?: Array<{
            label?: string;
            confidence?: number;
            bbox?: { x: number; y: number; width: number; height: number } | number[];
            segmentation_desc?: string;
            attributes?: string;
          }>;
          alerts?: string[];
        } | null = null;

        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          try { parsed = JSON.parse(jsonMatch[0]); } catch { parsed = null; }
        }

        const sceneType = parsed?.scene_type || '未知';
        const sceneDescription = parsed?.scene_description || '';
        const detectedObjects: DetectionObject[] = [];
        const matchedLabels: string[] = [];
        const frameAlerts: string[] = [];

        if (parsed?.objects) {
          for (const obj of parsed.objects) {
            if (!obj.label || !targetLabelNames.includes(obj.label)) continue;
            const confidence = typeof obj.confidence === 'number' ? obj.confidence : 0.5;
            if (confidence < threshold) continue;

            let bbox = { x: 0, y: 0, width: 0, height: 0 };
            if (obj.bbox && outputMode !== 'segment') {
              if (Array.isArray(obj.bbox)) {
                bbox = { x: obj.bbox[0] || 0, y: obj.bbox[1] || 0, width: obj.bbox[2] || 0, height: obj.bbox[3] || 0 };
              } else {
                bbox = { x: obj.bbox.x || 0, y: obj.bbox.y || 0, width: obj.bbox.width || 0, height: obj.bbox.height || 0 };
              }
            }

            detectedObjects.push({
              label: obj.label,
              confidence,
              bbox,
              segmentation_desc: obj.segmentation_desc,
              attributes: obj.attributes,
              color: labelColorMap[obj.label] || '#7C5CFF',
            });

            if (!matchedLabels.includes(obj.label)) matchedLabels.push(obj.label);
          }
        }

        if (parsed?.alerts && parsed.alerts.length > 0) {
          frameAlerts.push(...parsed.alerts);
        }

        // 判断是否为关键帧
        let isKeyframe = false;
        let keyframeReason = '';
        const objectCount = detectedObjects.length;
        const currentLabelSet = matchedLabels.sort().join(',');

        if (i === 0) {
          isKeyframe = true;
          keyframeReason = '视频起始帧';
        } else if (sceneType !== prevSceneType) {
          isKeyframe = true;
          keyframeReason = `场景变化: ${prevSceneType} → ${sceneType}`;
        } else if (Math.abs(objectCount - prevObjectCount) >= 2) {
          isKeyframe = true;
          keyframeReason = `目标数量显著变化: ${prevObjectCount} → ${objectCount}`;
        } else if (currentLabelSet !== prevLabelSet && matchedLabels.length > 0) {
          isKeyframe = true;
          keyframeReason = `标签组合变化`;
        } else if (frameAlerts.length > 0) {
          isKeyframe = true;
          keyframeReason = '发现异常告警';
        }

        frameResults.push({
          index: i,
          timestamp: frame.timestamp,
          base64: base64Data,
          scene_type: sceneType,
          scene_description: sceneDescription,
          objects: detectedObjects,
          alerts: frameAlerts,
          matched_labels: matchedLabels,
          is_keyframe: isKeyframe,
          keyframe_reason: keyframeReason,
        });

        prevSceneType = sceneType;
        prevObjectCount = objectCount;
        prevLabelSet = currentLabelSet;

      } catch (err) {
        console.error(`[detect-frames] 帧 ${i} 检测失败:`, err);
        frameResults.push({
          index: i,
          timestamp: frame.timestamp,
          base64: base64Data,
          scene_type: '检测失败',
          scene_description: '',
          objects: [],
          alerts: [],
          matched_labels: [],
          is_keyframe: false,
          keyframe_reason: '检测失败',
        });
      }
    }

    // 5. 生成视频分析报告
    const keyframes = frameResults.filter((f) => f.is_keyframe);
    const allObjects = frameResults.flatMap((f) => f.objects);
    const allAlerts = frameResults.flatMap((f) => f.alerts);
    const allMatchedLabels = [...new Set(frameResults.flatMap((f) => f.matched_labels))];
    const sceneTypes = [...new Set(frameResults.map((f) => f.scene_type))];

    // 标签分析
    const labelAnalysisMap = new Map<string, { count: number; confidences: number[]; frameIndices: number[] }>();
    for (const frame of frameResults) {
      for (const obj of frame.objects) {
        const existing = labelAnalysisMap.get(obj.label);
        if (existing) {
          existing.count++;
          existing.confidences.push(obj.confidence);
          existing.frameIndices.push(frame.index);
        } else {
          labelAnalysisMap.set(obj.label, { count: 1, confidences: [obj.confidence], frameIndices: [frame.index] });
        }
      }
    }

    const labelAnalysis = Array.from(labelAnalysisMap.entries()).map(([label, data]) => ({
      label,
      total_count: data.count,
      frame_indices: data.frameIndices,
      avg_confidence: data.confidences.reduce((a, b) => a + b, 0) / data.confidences.length,
      max_confidence: Math.max(...data.confidences),
    }));

    const report: VideoReport = {
      summary: {
        total_frames: frameResults.length,
        keyframe_count: keyframes.length,
        total_objects: allObjects.length,
        total_alerts: allAlerts.length,
        scene_types: sceneTypes,
        matched_labels: allMatchedLabels,
      },
      label_analysis: labelAnalysis,
      keyframes: keyframes.map((kf) => ({
        index: kf.index,
        timestamp: kf.timestamp,
        scene_type: kf.scene_type,
        keyframe_reason: kf.keyframe_reason,
        matched_labels: kf.matched_labels,
        object_count: kf.objects.length,
        alerts: kf.alerts,
      })),
      alerts_summary: allAlerts.length > 0 ? [...new Set(allAlerts)] : ['未发现异常告警'],
      timeline: frameResults.map((f) => ({
        index: f.index,
        timestamp: f.timestamp,
        scene_type: f.scene_type,
        is_keyframe: f.is_keyframe,
        object_count: f.objects.length,
        matched_labels: f.matched_labels,
      })),
    };

    // 6. 保存任务和结果到数据库
    const taskId = crypto.randomUUID();
    try {
      await supabase.from('tasks').insert({
        id: taskId,
        task_type: 'video',
        status: 'completed',
        protocol_type: null,
        stream_url: null,
        frame_interval: 2,
        dag_config: {
          name: '视频帧检测',
          type: 'video_frames',
          label_names: targetLabelNames,
          output_mode: outputMode,
        },
      });

      // 保存每帧结果
      for (const frame of frameResults) {
        const { error: insertError } = await supabase.from('results').insert({
          task_id: taskId,
          result_type: outputMode,
          frame_index: frame.index,
          original_image: frame.base64,
          detection_result: {
            scene_type: frame.scene_type,
            scene_description: frame.scene_description,
            objects: frame.objects,
            alerts: frame.alerts,
            matched_labels: frame.matched_labels,
            is_keyframe: frame.is_keyframe,
            keyframe_reason: frame.keyframe_reason,
            timestamp: frame.timestamp,
          },
        });
        if (insertError) {
          // 如果 base64 太大导致失败，尝试不带图片保存
          const { error: retryError } = await supabase.from('results').insert({
            task_id: taskId,
            result_type: outputMode,
            frame_index: frame.index,
            original_image: '',
            detection_result: {
              scene_type: frame.scene_type,
              scene_description: frame.scene_description,
              objects: frame.objects,
              alerts: frame.alerts,
              matched_labels: frame.matched_labels,
              is_keyframe: frame.is_keyframe,
              keyframe_reason: frame.keyframe_reason,
              timestamp: frame.timestamp,
            },
          });
          if (retryError) {
            console.error(`[detect-frames] 保存帧 ${frame.index} 结果失败: ${retryError.message}`);
          }
        }
      }
    } catch (dbErr) {
      console.error('[detect-frames] 保存任务记录失败:', dbErr);
    }

    // 7. 记录 token 用量
    const totalTokens = totalInputTokens + totalOutputTokens;
    const inputCost = (totalInputTokens / 1000) * (selectedModel?.input_price_per_1k || 0);
    const outputCost = (totalOutputTokens / 1000) * (selectedModel?.output_price_per_1k || 0);
    const totalCost = inputCost + outputCost;

    try {
      await supabase.from('token_usage').insert({
        model_id: selectedModel?.id || '',
        model_name: selectedModel?.name || llmModelId,
        input_tokens: totalInputTokens,
        output_tokens: totalOutputTokens,
        total_tokens: totalTokens,
        input_cost: inputCost,
        output_cost: outputCost,
        total_cost: totalCost,
        task_type: 'video_frames',
        task_id: taskId,
      });
    } catch { /* ignore */ }

    return NextResponse.json({
      success: true,
      data: {
        task_id: taskId,
        frames: frameResults,
        report,
        token_usage: {
          input_tokens: totalInputTokens,
          output_tokens: totalOutputTokens,
          total_tokens: totalTokens,
          input_cost: inputCost,
          output_cost: outputCost,
          total_cost: totalCost,
        },
        model: { name: selectedModel?.name || llmModelId },
      },
    });
  } catch (error) {
    console.error('[detect-frames] 错误:', error);
    const msg = error instanceof Error ? error.message : '视频帧检测失败';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
