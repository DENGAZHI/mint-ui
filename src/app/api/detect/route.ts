import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const maxDuration = 120;

// 估算文本的 token 数量（中文约1.5 tokens/字，英文约1.3 tokens/word，图片按固定值估算）
function estimateTokens(text: string): number {
  if (!text) return 0;
  // 中文部分：约1.5 tokens/字符
  const chineseChars = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  // 英文部分：约1.3 tokens/word
  const englishWords = (text.match(/[a-zA-Z]+/g) || []).length;
  // 其他字符（数字、标点、空格等）：约0.5 tokens/字符
  const otherChars = text.length - chineseChars - (text.match(/[a-zA-Z]+/g) || []).join('').length;
  return Math.ceil(chineseChars * 1.5 + englishWords * 1.3 + otherChars * 0.5);
}

// 估算图片 token 数量（根据分辨率，大约 85 tokens per 512x512 tile）
function estimateImageTokens(base64Length: number): number {
  // base64 长度大约是原始数据的 4/3 倍
  const approxBytes = base64Length * 0.75;
  // 假设 JPEG 压缩比约 10:1，估算像素数
  const approxPixels = approxBytes * 10;
  const tiles = Math.max(1, Math.ceil(Math.sqrt(approxPixels) / 512) ** 2);
  return tiles * 85 + 170; // 每tile 85 tokens + 基础开销
}

interface LabelItem {
  id: string;
  name: string;
  description: string;
  category: string;
  color: string;
  is_enabled: boolean;
}

type OutputMode = 'detect' | 'segment' | 'detect_segment';

interface DetectResult {
  index: number;
  original_image: string;
  scene_type?: string;
  scene_description?: string;
  environment_description?: string;
  objects?: {
    label: string;
    confidence: number;
    bbox: { x: number; y: number; width: number; height: number };
    attributes?: string;
    segmentation_desc?: string;
    color: string;
  }[];
  alerts?: string[];
  output_mode?: string;
  error?: string;
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();
  const { LLMClient, Config, HeaderUtils } = await import('coze-coding-dev-sdk');
  const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);

  try {
    const formData = await request.formData();
    const files = formData.getAll('images') as File[];
    const sceneId = formData.get('scene_id') as string | null;
    const labelNamesStr = formData.get('label_names') as string | null;
    const outputMode = (formData.get('output_mode') as OutputMode) || 'detect';
    const modelId = formData.get('model_id') as string | null;

    if (!files || files.length === 0) {
      return NextResponse.json({ success: false, error: '请上传至少一张图片' }, { status: 400 });
    }

    // 1.5 获取模型配置
    interface ModelConfig { id: string; name: string; model_id: string; provider: string; input_price_per_1k: number; output_price_per_1k: number }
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

    // 1. 从数据库读取启用的标签
    let labels: LabelItem[] = [];
    let targetLabelNames: string[] = [];

    if (sceneId) {
      const { data: sceneLabels } = await supabase
        .from('scene_labels')
        .select('label_id')
        .eq('scene_id', sceneId);

      if (sceneLabels && sceneLabels.length > 0) {
        const labelIds = sceneLabels.map((sl: { label_id: string }) => sl.label_id);
        const { data } = await supabase
          .from('labels')
          .select('*')
          .in('id', labelIds)
          .eq('is_enabled', true);
        labels = data || [];
      }
    } else if (labelNamesStr) {
      let names: string[];
      try {
        const parsed = JSON.parse(labelNamesStr);
        names = Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        names = labelNamesStr.split(',').map((s: string) => s.trim()).filter(Boolean);
      }
      const { data } = await supabase
        .from('labels')
        .select('*')
        .in('name', names)
        .eq('is_enabled', true);
      labels = data || [];
    } else {
      const { data } = await supabase
        .from('labels')
        .select('*')
        .eq('is_enabled', true)
        .order('category', { ascending: true });
      labels = data || [];
    }

    targetLabelNames = labels.map((l) => l.name);

    if (targetLabelNames.length === 0) {
      return NextResponse.json({
        success: false,
        error: '没有可用的识别标签，请先在标签管理中添加标签',
      }, { status: 400 });
    }

    // 2. 构建标签颜色映射
    const labelColorMap: Record<string, string> = {};
    for (const label of labels) {
      labelColorMap[label.name] = label.color;
    }

    // 3. 构建检测指令和 prompt
    const labelNames = labels.map((l) => l.name);
    const detectCommand = `请检测：${labelNames.join('、')}`;

    const labelDetails = labels
      .map((l) => `  - "${l.name}": ${l.description}`)
      .join('\n');

    const modeInstructions: Record<OutputMode, string> = {
      detect: `## 分析模式：目标检测
对每个识别到的目标，提供矩形边界框(bbox)定位。`,
      segment: `## 分析模式：语义分割
对每个识别到的目标，用文字详细描述其在图片中的区域位置、轮廓形状和覆盖范围（segmentation_desc字段），不需要提供bbox。`,
      detect_segment: `## 分析模式：检测+分割
对每个识别到的目标，同时提供矩形边界框(bbox)定位和区域分割描述(segmentation_desc)，详细描述目标的轮廓形状和覆盖范围。`,
    };

    const bboxInstruction = (outputMode === 'segment')
      ? ''
      : `
### bbox 坐标规则（极其重要）
- bbox 使用归一化坐标 [x_min, y_min, x_max, y_max]，值范围 0~1
- x_min: 目标左边界在图片宽度方向的比例位置
- y_min: 目标上边界在图片高度方向的比例位置
- x_max: 目标右边界在图片宽度方向的比例位置
- y_max: 目标下边界在图片高度方向的比例位置
- 示例：图片左上角一个占图片约1/4大小的目标 → [0.05, 0.05, 0.3, 0.3]
- 示例：图片右侧中间位置的目标 → [0.6, 0.3, 0.9, 0.6]
- 为了确保目标边缘不被裁切，请将检测框的宽度和高度各向外扩展约 5%（即 x_min 减小0.05, x_max 增大0.05, y_min 减小0.05, y_max 增大0.05），但坐标不得小于0或大于1
- 务必仔细估算位置，不要随意填写 [0,0,0,0]`;

    const segDescInstruction = (outputMode !== 'detect')
      ? `
### segmentation_desc 规则
- 用文字描述目标在图片中的精确区域位置、轮廓形状
- 示例："位于图片右侧中间，呈现不规则椭圆形，覆盖水面和岸边交界区域"`
      : '';

    const objectsFormat = (outputMode === 'detect')
      ? `    {
      "label": "鸟类识别(东方白鹳)",
      "confidence": 0.95,
      "bbox": [0.05, 0.1, 0.35, 0.55],
      "attributes": "目标属性描述"
    },
    {
      "label": "人员",
      "confidence": 0.88,
      "bbox": [0.6, 0.3, 0.9, 0.9],
      "attributes": "目标属性描述"
    }`
      : (outputMode === 'segment')
        ? `    {
      "label": "鸟类识别(东方白鹳)",
      "confidence": 0.95,
      "segmentation_desc": "目标区域位置和轮廓描述",
      "attributes": "目标属性描述"
    }`
        : `    {
      "label": "鸟类识别(东方白鹳)",
      "confidence": 0.95,
      "bbox": [0.05, 0.1, 0.35, 0.55],
      "segmentation_desc": "目标区域位置和轮廓描述",
      "attributes": "目标属性描述"
    }`;

    const systemPrompt = `你是 SAIDA 算法调度平台的视觉识别引擎。

## 通用检测规则
1. 用户会通过标签指定要检测的类别，你必须只针对这些指定类别进行检测
2. 即使图片中有其他物体，只要用户没提到，坚决忽略
3. label 字段规则：
   - 对于普通目标类标签（如"人员"、"车辆"、"火焰"），直接使用标签名称作为 label
   - 对于识别类标签（如"鸟类识别"、"物种识别"），label 必须填写识别出的具体名称，格式为"标签名(具体名称)"，例如："鸟类识别(东方白鹳)"、"物种识别(银杏)"
   - 如果同一种类识别出多个不同个体，每个个体单独一条记录，各自标注具体名称

## 可识别标签及说明
${labelDetails}

${modeInstructions[outputMode]}

## 输出要求
1. 只输出用户指定标签体系中的类别，但识别类标签的 label 字段必须包含具体识别结果
2. 每个目标需提供：标签名称(label)、置信度(confidence, 0~1)、属性描述(attributes)
3. 如果没有匹配到任何标签，objects 返回空数组
4. 如有异常或需告警的目标，放入 alerts 数组
${bboxInstruction}${segDescInstruction}

## 输出格式（严格 JSON，不要输出其他内容）
{
  "scene_type": "场景类型（中文）",
  "scene_description": "场景描述（中文，一句话）",
  "environment_description": "环境描述（中文，描述拍摄环境：室内/室外、天气、光照、视角等）",
  "objects": [
${objectsFormat}
  ],
  "alerts": ["告警信息（如有）"]
}`;

    // 4. 生成任务 ID
    const taskId = crypto.randomUUID();

    // 5. 逐张识别
    const config = new Config();
    const llm = new LLMClient(config, customHeaders);

    const results: DetectResult[] = [];
    let totalInputTokens = 0;
    let totalOutputTokens = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const arrayBuffer = await file.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString('base64');
      const mimeType = file.type || 'image/jpeg';

      if (!mimeType.startsWith('image/')) {
        results.push({
          index: i,
          original_image: `data:${mimeType};base64,${base64}`,
          error: `不支持的文件类型: ${mimeType}`,
        });
        continue;
      }

      try {
        const imageUrl = `data:${mimeType};base64,${base64}`;

        const userPrompt = outputMode === 'segment'
          ? `${detectCommand}\n\n请仔细识别这张图片中指定的目标，对每个目标描述其在图片中的区域位置和轮廓形状，严格按照标签体系和输出格式要求输出。`
          : outputMode === 'detect'
            ? `${detectCommand}\n\n请仔细识别这张图片中指定的目标，为每个目标标注精确的边界框位置，严格按照标签体系和输出格式要求输出。`
            : `${detectCommand}\n\n请仔细识别这张图片中指定的目标，为每个目标同时标注边界框位置和区域分割描述，严格按照标签体系和输出格式要求输出。`;

        const messages = [
          { role: 'system' as const, content: systemPrompt },
          {
            role: 'user' as const,
            content: [
              { type: 'image_url' as const, image_url: { url: imageUrl, detail: 'high' as const } },
              { type: 'text' as const, text: userPrompt },
            ],
          },
        ];

        const response = await llm.invoke(messages, {
          model: llmModelId,
          temperature: 0.3,
        });

        const content = response.content || '';

        // 提取 token 用量（SDK可能不返回usage，使用估算）
        const usage = (response as unknown as Record<string, unknown>).usage as { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | undefined;
        if (usage && (usage.prompt_tokens || usage.completion_tokens)) {
          totalInputTokens += usage.prompt_tokens || 0;
          totalOutputTokens += usage.completion_tokens || 0;
        } else {
          // 估算 token：输入（system + user messages + 图片）+ 输出（content）
          let estimatedInput = 0;
          for (const msg of messages) {
            if (typeof msg.content === 'string') {
              estimatedInput += estimateTokens(msg.content);
            } else if (Array.isArray(msg.content)) {
              for (const part of msg.content) {
                if (part.type === 'text' && part.text) {
                  estimatedInput += estimateTokens(part.text);
                } else if (part.type === 'image_url' && part.image_url?.url) {
                  // base64 图片估算
                  const base64Data = part.image_url.url;
                  if (base64Data.startsWith('data:')) {
                    const base64Part = base64Data.split(',')[1] || '';
                    estimatedInput += estimateImageTokens(base64Part.length);
                  } else {
                    estimatedInput += 1000; // URL 图片固定估算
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
          environment_description?: string;
          objects?: {
            label?: string;
            confidence?: number;
            bbox?: { x: number; y: number; width: number; height: number } | number[];
            segmentation_desc?: string;
            attributes?: string;
          }[];
          alerts?: string[];
        } | null = null;

        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          try {
            parsed = JSON.parse(jsonMatch[0]);
          } catch {
            parsed = null;
          }
        }

        if (parsed) {
          // Normalize bbox coordinates
          const imgBuffer = Buffer.from(base64, 'base64');
          let imgW = 0, imgH = 0;
          // JPEG dimensions
          if (imgBuffer[0] === 0xFF && imgBuffer[1] === 0xD8) {
            let offset = 2;
            while (offset < imgBuffer.length) {
              if (imgBuffer[offset] !== 0xFF) break;
              const marker = imgBuffer[offset + 1];
              if (marker === 0xC0 || marker === 0xC2) {
                imgH = (imgBuffer[offset + 5] << 8) | imgBuffer[offset + 6];
                imgW = (imgBuffer[offset + 7] << 8) | imgBuffer[offset + 8];
                break;
              }
              const segLen = (imgBuffer[offset + 2] << 8) | imgBuffer[offset + 3];
              offset += 2 + segLen;
            }
          }
          // PNG dimensions
          if (imgBuffer[0] === 0x89 && imgBuffer[1] === 0x50) {
            imgW = (imgBuffer[16] << 24) | (imgBuffer[17] << 16) | (imgBuffer[18] << 8) | imgBuffer[19];
            imgH = (imgBuffer[20] << 24) | (imgBuffer[21] << 16) | (imgBuffer[22] << 8) | imgBuffer[23];
          }

          const objectsWithColors = (parsed.objects || []).map((obj) => {
            // bbox 归一化 + 自动外扩 5%
            let normalizedBbox: { x: number; y: number; width: number; height: number } = { x: 0, y: 0, width: 0, height: 0 };

            if (obj.bbox) {
              const b = obj.bbox;
              let xMin = 0, yMin = 0, xMax = 0, yMax = 0;

              if (Array.isArray(b) && b.length >= 4) {
                // [x_min, y_min, x_max, y_max] 格式
                if (b[0] <= 1 && b[1] <= 1 && b[2] <= 1 && b[3] <= 1) {
                  // 归一化坐标 0~1
                  xMin = b[0]; yMin = b[1]; xMax = b[2]; yMax = b[3];
                } else if (imgW > 0 && imgH > 0) {
                  // 像素坐标，转换为归一化
                  xMin = b[0] / imgW; yMin = b[1] / imgH;
                  xMax = b[2] / imgW; yMax = b[3] / imgH;
                }
              } else if (typeof b === 'object' && 'x' in b) {
                if (b.x > 1 || b.y > 1 || b.width > 1 || b.height > 1) {
                  // 百分比坐标 0~100 或像素坐标
                  if (b.x <= 100 && b.y <= 100 && b.width <= 100 && b.height <= 100) {
                    // 百分比坐标 0~100
                    xMin = b.x / 100; yMin = b.y / 100;
                    xMax = (b.x + b.width) / 100; yMax = (b.y + b.height) / 100;
                  } else if (imgW > 0 && imgH > 0) {
                    // 像素坐标
                    xMin = b.x / imgW; yMin = b.y / imgH;
                    xMax = (b.x + b.width) / imgW; yMax = (b.y + b.height) / imgH;
                  }
                } else {
                  // 归一化坐标 0~1
                  xMin = b.x; yMin = b.y;
                  xMax = b.x + b.width; yMax = b.y + b.height;
                }
              }

              // 自动外扩 5%（补偿大模型坐标不准）
              const expand = 0.05;
              xMin = Math.max(0, xMin - expand);
              yMin = Math.max(0, yMin - expand);
              xMax = Math.min(1, xMax + expand);
              yMax = Math.min(1, yMax + expand);

              // 转换为百分比坐标 {x, y, width, height}
              normalizedBbox = {
                x: Math.round(xMin * 1000) / 10,
                y: Math.round(yMin * 1000) / 10,
                width: Math.round((xMax - xMin) * 1000) / 10,
                height: Math.round((yMax - yMin) * 1000) / 10,
              };
            }

            return {
              label: obj.label || '未知',
              confidence: obj.confidence || 0,
              bbox: normalizedBbox,
              ...(obj.segmentation_desc ? { segmentation_desc: obj.segmentation_desc } : {}),
              ...(obj.attributes ? { attributes: obj.attributes } : {}),
              color: labelColorMap[obj.label || ''] || '#7C5CFF',
            };
          });

          results.push({
            index: i,
            original_image: `data:${mimeType};base64,${base64}`,
            scene_type: parsed.scene_type || '未知场景',
            scene_description: parsed.scene_description || '',
            environment_description: parsed.environment_description || '',
            output_mode: outputMode,
            objects: objectsWithColors,
            alerts: parsed.alerts || [],
          });
        } else {
          results.push({
            index: i,
            original_image: `data:${mimeType};base64,${base64}`,
            scene_type: '识别失败',
            scene_description: content.substring(0, 200),
            objects: [],
            alerts: [],
          });
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '识别失败';
        results.push({
          index: i,
          original_image: `data:${mimeType};base64,${base64}`,
          error: errorMsg,
        });
      }
    }

    // 6. 保存任务记录
    await supabase.from('tasks').insert({
      id: taskId,
      task_type: 'image',
      status: 'completed',
      protocol_type: null,
      stream_url: null,
      frame_interval: 1,
      dag_config: {
        name: '标签驱动识别',
        type: 'label_driven',
        label_names: targetLabelNames,
        scene_id: sceneId,
        output_mode: outputMode,
      },
    });

    // 7. 保存检测结果到数据库
    const completedResults = results.filter((r) => !r.error);
    for (const result of completedResults) {
      const { error: insertError } = await supabase.from('results').insert({
        task_id: taskId,
        result_type: outputMode,
        frame_index: result.index,
        original_image: result.original_image,
        detection_result: {
          scene_type: result.scene_type,
          scene_description: result.scene_description,
          environment_description: result.environment_description,
          objects: result.objects,
          alerts: result.alerts,
        },
      });
      if (insertError) {
        console.error(`[detect] 保存结果失败: ${insertError.message}`);
        // 如果 original_image 太大导致失败，尝试不带图片保存
        const { error: retryError } = await supabase.from('results').insert({
          task_id: taskId,
          result_type: outputMode,
          frame_index: result.index,
          original_image: null,
          detection_result: {
            scene_type: result.scene_type,
            scene_description: result.scene_description,
            environment_description: result.environment_description,
            objects: result.objects,
            alerts: result.alerts,
          },
        });
        if (retryError) {
          console.error(`[detect] 重试保存结果也失败: ${retryError.message}`);
        }
      }
    }

    // 8. 记录 token 使用量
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
        image_count: completedResults.length,
        labels_used: targetLabelNames,
        output_mode: outputMode,
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        task_id: taskId,
        model: selectedModel ? { id: selectedModel.id, name: selectedModel.name, model_id: selectedModel.model_id } : null,
        labels_used: targetLabelNames,
        output_mode: outputMode,
        token_usage: {
          input_tokens: totalInputTokens,
          output_tokens: totalOutputTokens,
          total_tokens: totalInputTokens + totalOutputTokens,
          input_cost: selectedModel ? (totalInputTokens / 1000) * (Number(selectedModel.input_price_per_1k) || 0) : 0,
          output_cost: selectedModel ? (totalOutputTokens / 1000) * (Number(selectedModel.output_price_per_1k) || 0) : 0,
          total_cost: selectedModel ? (totalInputTokens / 1000) * (Number(selectedModel.input_price_per_1k) || 0) + (totalOutputTokens / 1000) * (Number(selectedModel.output_price_per_1k) || 0) : 0,
        },
        results,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '检测失败';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
