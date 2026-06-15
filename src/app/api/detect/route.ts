// POST /api/detect - 多模态智能图片识别
import { NextRequest, NextResponse } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

// 检测结果类型定义
interface DetectedObject {
  category: string;    // 中文类别
  label: string;       // 中文标签
  confidence: number;
  bbox: {
    x: number;         // 相对位置 0-1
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

// 用于颜色分配的类别色板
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

const DEFAULT_COLOR = "#6B7280";

function getColorForCategory(category: string): string {
  for (const [key, color] of Object.entries(CATEGORY_COLORS)) {
    if (category.includes(key)) return color;
  }
  return DEFAULT_COLOR;
}

const SYSTEM_PROMPT = `你是一个专业的图像识别分析系统。请仔细分析提供的图片，识别出图片中所有的目标对象和场景信息。

重要要求：
1. 所有标签和类别必须使用标准中文
2. 识别范围不限，包括但不限于：车辆、人员、动物、建筑、植被、水体、设施、行为、安全事件等
3. 对于检测到的每个目标，给出其在图片中的大致位置（用百分比表示的矩形框）
4. 如果发现需要关注的情况（如违规行为、安全隐患、异常状况等），请在alerts中标注

请严格按照以下JSON格式返回结果，不要包含任何其他文字说明：
{
  "scene_type": "场景类型（中文，如：道路交通、水域监控、工业厂区、城市街道、公园绿地等）",
  "scene_description": "对图片场景的简要描述（中文，1-2句话）",
  "objects": [
    {
      "category": "目标所属大类（中文，如：车辆、人员、动物、建筑、设施、物品等）",
      "label": "具体目标标签（中文，如：小轿车、行人、垂钓者、狗、路灯等）",
      "confidence": 0.95,
      "bbox": {
        "x": 0.1,
        "y": 0.2,
        "width": 0.3,
        "height": 0.4
      },
      "attributes": {
        "属性名": "属性值"
      }
    }
  ],
  "alerts": ["需要关注的告警信息（如有）"]
}

注意：
- bbox中的x,y是目标左上角相对于图片的百分比位置，width和height是目标的百分比宽高
- 如果无法准确定位，bbox可以给一个大致位置
- confidence范围0-1，表示识别置信度
- attributes为可选字段，包含目标的具体属性（如颜色、状态、行为等）
- 至少识别出图片中的主要目标，尽量全面`;

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const files = formData.getAll("images") as File[];

    if (!files || files.length === 0) {
      return NextResponse.json({ success: false, error: "请上传至少一张图片" }, { status: 400 });
    }

    // 初始化 LLM 客户端
    const config = new Config();
    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const client = new LLMClient(config, customHeaders);

    // 创建任务记录
    const taskId = uuidv4();
    const supabase = getSupabaseClient();
    await supabase.from("tasks").insert({
      id: taskId,
      task_type: "image",
      status: "running",
      dag_config: { name: "多模态智能识别", type: "multimodal_llm" },
    });

    // 处理每张图片
    const results = await Promise.all(
      files.map(async (file, index) => {
        const buffer = Buffer.from(await file.arrayBuffer());
        const base64Image = `data:${file.type};base64,${buffer.toString("base64")}`;

        // 调用多模态模型进行识别
        const messages = [
          {
            role: "user" as const,
            content: [
              { type: "text" as const, text: SYSTEM_PROMPT },
              {
                type: "image_url" as const,
                image_url: {
                  url: base64Image,
                  detail: "high" as const,
                },
              },
            ],
          },
        ];

        let llmResponse = "";
        try {
          const response = await client.invoke(messages, {
            model: "doubao-seed-2-0-pro-260215",
            temperature: 0.3,
          });
          llmResponse = response.content;
        } catch (llmError) {
          console.error("LLM调用失败:", llmError);
          // 降级：返回基础识别结果
          const fallbackResult: DetectionResult = {
            scene_type: "识别失败",
            scene_description: "多模态模型调用失败，请稍后重试",
            objects: [],
            alerts: ["模型调用异常，无法完成识别"],
          };
          return {
            index,
            original_image: base64Image,
            detection: fallbackResult,
            annotations: [],
          };
        }

        // 解析 LLM 返回的 JSON
        let detection: DetectionResult;
        try {
          // 尝试提取 JSON 内容（LLM 可能返回带 markdown 代码块的文本）
          const jsonMatch = llmResponse.match(/```json\s*([\s\S]*?)```/) ||
                           llmResponse.match(/```\s*([\s\S]*?)```/) ||
                           [null, llmResponse];
          const jsonStr = jsonMatch[1] || llmResponse;
          detection = JSON.parse(jsonStr.trim());
        } catch {
          // JSON 解析失败，构造兜底结果
          detection = {
            scene_type: "分析结果",
            scene_description: llmResponse.slice(0, 200),
            objects: [],
            alerts: [],
          };
        }

        // 为每个检测对象添加颜色和转换 bbox 为绝对坐标
        const annotations = (detection.objects || []).map((obj) => ({
          ...obj,
          color: getColorForCategory(obj.category || ""),
          // 保存百分比 bbox，前端绘制时转换
          bbox_percent: obj.bbox,
        }));

        // 保存结果到数据库
        const resultId = uuidv4();
        await supabase.from("results").insert({
          id: resultId,
          task_id: taskId,
          frame_index: index,
          timestamp: new Date().toISOString(),
          algorithm_name: "多模态智能识别",
          detection_result: detection,
          original_image: base64Image,
        });

        return {
          index,
          original_image: base64Image,
          detection,
          annotations,
        };
      })
    );

    // 更新任务状态
    await supabase.from("tasks").update({
      status: "completed",
      updated_at: new Date().toISOString(),
    }).eq("id", taskId);

    return NextResponse.json({
      success: true,
      data: {
        task_id: taskId,
        results,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    console.error("图片检测错误:", message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
