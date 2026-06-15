import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const maxDuration = 120;

interface LabelItem {
  id: string;
  name: string;
  description: string;
  category: string;
  color: string;
  is_enabled: boolean;
}

interface DetectResult {
  index: number;
  original_image: string;
  scene_type?: string;
  scene_description?: string;
  objects?: {
    label: string;
    confidence: number;
    bbox: { x: number; y: number; width: number; height: number };
    attributes?: string;
    color: string;
  }[];
  alerts?: string[];
  error?: string;
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();
  // Dynamic import to avoid webpack bundling issues with coze-coding-dev-sdk
  const { LLMClient, Config, HeaderUtils } = await import('coze-coding-dev-sdk');
  const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);

  try {
    const formData = await request.formData();
    const files = formData.getAll('images') as File[];
    const sceneId = formData.get('scene_id') as string | null;
    const labelNamesStr = formData.get('label_names') as string | null;

    if (!files || files.length === 0) {
      return NextResponse.json({ success: false, error: '请上传至少一张图片' }, { status: 400 });
    }

    // 1. 从数据库读取启用的标签
    let labels: LabelItem[] = [];
    let targetLabelNames: string[] = [];

    if (sceneId) {
      // 按场景ID获取关联标签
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
      // 按标签名称获取 - 支持 JSON 数组或逗号分隔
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
      // 获取所有启用的标签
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
    const labelDescMap: Record<string, string> = {};
    for (const label of labels) {
      labelColorMap[label.name] = label.color;
      labelDescMap[label.name] = label.description;
    }

    // 3. 构建标签体系的 prompt
    const labelSystem = labels
      .map((l) => `- "${l.name}"（${l.category}类）: ${l.description}`)
      .join('\n');

    const systemPrompt = `你是 SAIDA 算法调度平台的视觉识别引擎。你需要根据以下标签体系识别图片中的目标。

## 可识别标签体系
${labelSystem}

## 输出要求
1. 严格按照上述标签体系进行识别，只输出标签体系中存在的标签名称
2. 每个目标需提供：标签名称(label)、置信度(confidence, 0-1)、边界框(bbox, 百分比坐标)、属性描述(attributes)
3. bbox 使用归一化百分比坐标：{ x: 左上角X%, y: 左上角Y%, width: 宽度%, height: 高度% }，值为0-100
4. 如果没有匹配到任何标签，objects 返回空数组
5. 如有异常或需告警的目标，放入 alerts 数组

## 输出格式（严格 JSON）
{
  "scene_type": "场景类型（中文）",
  "scene_description": "场景描述（中文，一句话）",
  "objects": [
    {
      "label": "标签名称（必须来自标签体系）",
      "confidence": 0.95,
      "bbox": { "x": 10, "y": 20, "width": 30, "height": 40 },
      "attributes": "目标属性描述（中文）"
    }
  ],
  "alerts": ["告警信息（如有）"]
}`;

    // 4. 生成任务 ID
    const taskId = crypto.randomUUID();

    // 5. 逐张识别
    const config = new Config();
    const llm = new LLMClient(config, customHeaders);

    const results: DetectResult[] = [];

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

        const messages = [
          { role: 'system' as const, content: systemPrompt },
          {
            role: 'user' as const,
            content: [
              { type: 'image_url' as const, image_url: { url: imageUrl, detail: 'high' as const } },
              { type: 'text' as const, text: '请识别这张图片中的所有目标，严格按照标签体系输出结果。' },
            ],
          },
        ];

        const response = await llm.invoke(messages, {
          model: 'doubao-seed-2-0-pro-260215',
          temperature: 0.3,
        });

        const content = response.content || '';

        // 解析 JSON
        let parsed: {
          scene_type?: string;
          scene_description?: string;
          objects?: { label: string; confidence: number; bbox: { x: number; y: number; width: number; height: number }; attributes?: string }[];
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
          const objectsWithColors = (parsed.objects || []).map((obj) => ({
            ...obj,
            color: labelColorMap[obj.label] || '#7C5CFF',
          }));

          results.push({
            index: i,
            original_image: `data:${mimeType};base64,${base64}`,
            scene_type: parsed.scene_type || '未知场景',
            scene_description: parsed.scene_description || '',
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
      },
    });

    // 7. 保存检测结果（含原图和标注图 base64）
    const completedResults = results.filter((r) => !r.error);
    for (const result of completedResults) {
      // 生成标注图 base64（直接使用前端 canvas 绘制逻辑的等价方案：将 objects 信息存入 content）
      await supabase.from('results').insert({
        task_id: taskId,
        result_type: 'image',
        frame_index: result.index,
        original_image: result.original_image,
        annotated_image: null, // 标注图由前端根据 objects 绘制，无需后端渲染
        detection_result: {
          scene_type: result.scene_type,
          scene_description: result.scene_description,
          objects: result.objects,
          alerts: result.alerts,
        },
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        task_id: taskId,
        labels_used: targetLabelNames,
        results,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '检测失败';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
