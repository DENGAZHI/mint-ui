// POST /api/upload - 图片上传与算法检测
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { getAlgorithm } from "@/lib/algorithms";
import { DAGEngine, DEFAULT_DAG_CONFIG, FIRE_SMOKE_DAG_CONFIG, type DAGConfig } from "@/lib/scheduler";
import { v4 as uuidv4 } from "uuid";

// 颜色映射 - 不同算法用不同颜色标注
const COLOR_MAP: Record<string, string> = {
  vehicle_detect: "#3B82F6",
  smoke_fire: "#EF4444",
  plate_recog: "#10B981",
  type_classify: "#F59E0B",
  llm_fallback: "#8B5CF6",
};

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const files = formData.getAll("images") as File[];
    const dagName = formData.get("dag") as string || "交通监控链路";

    if (!files || files.length === 0) {
      return NextResponse.json({ success: false, error: "请上传至少一张图片" }, { status: 400 });
    }

    // 选择 DAG 配置
    const dagConfig: DAGConfig = dagName === "烟火检测链路" ? FIRE_SMOKE_DAG_CONFIG : DEFAULT_DAG_CONFIG;
    const engine = new DAGEngine(dagConfig);

    // 创建任务记录
    const taskId = uuidv4();
    const client = getSupabaseClient();
    await client.from("tasks").insert({
      id: taskId,
      task_type: "image",
      status: "running",
      dag_config: dagConfig,
    });

    // 处理每张图片
    const results = await Promise.all(
      files.map(async (file, index) => {
        const buffer = Buffer.from(await file.arrayBuffer());
        const base64Image = `data:${file.type};base64,${buffer.toString("base64")}`;

        // 执行 DAG
        const context = await engine.execute(base64Image, async (algoName: string, _imageData: string) => {
          const algo = getAlgorithm(algoName);
          if (!algo) return { algorithm_name: algoName, confidence: 0, data: { error: "算法未找到" } };
          return await algo.predict(base64Image);
        });

        // 收集所有标注框
        const allBboxes: Array<{
          label: string;
          bbox: [number, number, number, number];
          confidence: number;
          algorithm_name: string;
          color: string;
        }> = [];

        for (const [algoName, result] of Object.entries(context.results)) {
          const r = result as { bboxes?: Array<{ label: string; bbox: [number, number, number, number]; confidence: number }> };
          if (r.bboxes) {
            for (const bbox of r.bboxes) {
              allBboxes.push({
                ...bbox,
                algorithm_name: algoName,
                color: COLOR_MAP[algoName] || "#6B7280",
              });
            }
          }
        }

        // 生成标注图片的 SVG（用 SVG 叠加在原图上）
        const annotatedSvg = generateAnnotationSvg(allBboxes);

        // 保存结果
        const resultId = uuidv4();
        await client.from("results").insert({
          id: resultId,
          task_id: taskId,
          frame_index: index,
          timestamp: new Date().toISOString(),
          algorithm_name: dagConfig.name,
          detection_result: context.results,
          annotated_image: annotatedSvg,
          original_image: base64Image,
        });

        return {
          index,
          original_image: base64Image,
          annotations: allBboxes,
          annotated_svg: annotatedSvg,
          detection_results: context.results,
        };
      })
    );

    // 更新任务状态
    await client.from("tasks").update({
      status: "completed",
      updated_at: new Date().toISOString(),
    }).eq("id", taskId);

    return NextResponse.json({
      success: true,
      data: {
        task_id: taskId,
        dag_name: dagConfig.name,
        results,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

function generateAnnotationSvg(
  bboxes: Array<{ label: string; bbox: [number, number, number, number]; confidence: number; algorithm_name: string; color: string }>
): string {
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" style="position:absolute;top:0;left:0;">`;
  for (const bbox of bboxes) {
    const [x1, y1, x2, y2] = bbox.bbox;
    const scaledX1 = (x1 / 800) * 100;
    const scaledY1 = (y1 / 600) * 100;
    const scaledW = ((x2 - x1) / 800) * 100;
    const scaledH = ((y2 - y1) / 600) * 100;
    svg += `<rect x="${scaledX1}%" y="${scaledY1}%" width="${scaledW}%" height="${scaledH}%" fill="none" stroke="${bbox.color}" stroke-width="2"/>`;
    svg += `<text x="${scaledX1}%" y="${scaledY1 - 2}%" fill="${bbox.color}" font-size="12" font-weight="bold">${bbox.label} ${(bbox.confidence * 100).toFixed(0)}%</text>`;
  }
  svg += `</svg>`;
  return svg;
}
