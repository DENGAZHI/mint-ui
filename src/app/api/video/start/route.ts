// POST /api/video/start - 启动视频流任务
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { getAlgorithm } from "@/lib/algorithms";
import { DAGEngine, DEFAULT_DAG_CONFIG, FIRE_SMOKE_DAG_CONFIG, type DAGConfig } from "@/lib/scheduler";
import { simulateGBStream, type GB28181Params } from "@/lib/video/gb28181-sim";
import { wsManager } from "@/lib/websocket/manager";
import { v4 as uuidv4 } from "uuid";

// 活跃的视频任务
const activeVideoTasks: Map<string, NodeJS.Timeout> = new Map();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { protocol_type, stream_url, gb_params, frame_interval, dag_name } = body;

    if (!protocol_type) {
      return NextResponse.json({ success: false, error: "请选择协议类型" }, { status: 400 });
    }

    let finalStreamUrl = stream_url;
    let gbSimLog: string[] | undefined;

    // 国标协议特殊处理
    if (protocol_type === "gb28181") {
      if (!gb_params) {
        return NextResponse.json({ success: false, error: "请提供国标参数" }, { status: 400 });
      }
      const gbResult = simulateGBStream(gb_params as GB28181Params);
      finalStreamUrl = gbResult.mock_rtsp_url;
      gbSimLog = gbResult.sim_log;
    } else if (!stream_url) {
      return NextResponse.json({ success: false, error: "请提供流地址" }, { status: 400 });
    }

    const taskId = uuidv4();
    const interval = frame_interval || 1;
    const dagConfig: DAGConfig = dag_name === "烟火检测链路" ? FIRE_SMOKE_DAG_CONFIG : DEFAULT_DAG_CONFIG;

    // 创建任务记录
    const client = getSupabaseClient();
    await client.from("tasks").insert({
      id: taskId,
      task_type: "video",
      status: "running",
      protocol_type,
      stream_url: finalStreamUrl,
      gb_params: gb_params || null,
      frame_interval: interval,
      dag_config: dagConfig,
    });

    // 启动模拟视频流处理（使用定时器模拟抽帧和算法执行）
    startVideoSimulation(taskId, interval, dagConfig, finalStreamUrl || "");

    const responseData: Record<string, unknown> = {
      task_id: taskId,
      status: "running",
      protocol_type,
      stream_url: finalStreamUrl,
      frame_interval: interval,
      dag_name: dagConfig.name,
    };

    if (gbSimLog) {
      responseData.gb_sim_log = gbSimLog;
      responseData.is_simulated = true;
    }

    return NextResponse.json({
      success: true,
      data: responseData,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

function startVideoSimulation(
  taskId: string,
  frameInterval: number,
  dagConfig: DAGConfig,
  _streamUrl: string
): void {
  const engine = new DAGEngine(dagConfig);
  let frameIndex = 0;

  const timer = setInterval(async () => {
    try {
      // 检查任务是否还在运行
      const client = getSupabaseClient();
      const { data: task } = await client.from("tasks").select("status").eq("id", taskId).maybeSingle();
      if (!task || task.status !== "running") {
        clearInterval(timer);
        activeVideoTasks.delete(taskId);
        return;
      }

      // 生成模拟图像数据
      const mockImageData = `data:image/png;base64,${Buffer.from(`frame_${frameIndex}`).toString("base64")}`;

      // 执行 DAG
      const context = await engine.execute(mockImageData, async (algoName: string, _imgData: string) => {
        const algo = getAlgorithm(algoName);
        if (!algo) return { algorithm_name: algoName, confidence: 0, data: { error: "算法未找到" } };
        return await algo.predict(mockImageData);
      });

      // 收集所有标注框
      const allBboxes: Array<{
        label: string;
        bbox: [number, number, number, number];
        confidence: number;
        algorithm_name: string;
      }> = [];

      for (const [algoName, result] of Object.entries(context.results)) {
        const r = result as { bboxes?: Array<{ label: string; bbox: [number, number, number, number]; confidence: number }> };
        if (r.bboxes) {
          for (const bbox of r.bboxes) {
            allBboxes.push({ ...bbox, algorithm_name: algoName });
          }
        }
      }

      // 生成模拟标注帧
      const colors = ["#3B82F6", "#EF4444", "#10B981", "#F59E0B", "#8B5CF6"];
      let svgRects = "";
      allBboxes.forEach((bbox, i) => {
        const [x1, y1, x2, y2] = bbox.bbox;
        const color = colors[i % colors.length];
        svgRects += `<rect x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" fill="none" stroke="${color}" stroke-width="3"/>`;
        svgRects += `<text x="${x1}" y="${y1 - 5}" fill="${color}" font-size="14" font-weight="bold">${bbox.label} ${(bbox.confidence * 100).toFixed(0)}%</text>`;
      });

      // 生成模拟帧图片（带标注）
      const svgFrame = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
        <rect width="800" height="600" fill="#1a1a2e"/>
        <text x="400" y="30" text-anchor="middle" fill="#8892b0" font-size="14">模拟视频流 - 帧 #${frameIndex}</text>
        <text x="400" y="50" text-anchor="middle" fill="#8892b0" font-size="12">DAG: ${dagConfig.name}</text>
        ${svgRects}
        <text x="10" y="580" fill="#64ffda" font-size="11">Task: ${taskId.slice(0, 8)}... | Frame: ${frameIndex} | Time: ${new Date().toLocaleTimeString()}</text>
      </svg>`;
      const annotatedBase64 = `data:image/svg+xml;base64,${Buffer.from(svgFrame).toString("base64")}`;

      const resultData = {
        frame_index: frameIndex,
        timestamp: new Date().toISOString(),
        detection_results: context.results,
        bboxes: allBboxes,
        annotated_frame: annotatedBase64,
      };

      // 通过 WebSocket 推送
      wsManager.broadcastToTask(taskId, resultData);

      // 保存到数据库（每10帧保存一次，避免数据量过大）
      if (frameIndex % 10 === 0) {
        await client.from("results").insert({
          id: uuidv4(),
          task_id: taskId,
          frame_index: frameIndex,
          timestamp: new Date().toISOString(),
          algorithm_name: dagConfig.name,
          detection_result: context.results,
        });
      }

      frameIndex++;
    } catch (err) {
      console.error("视频帧处理错误:", err);
    }
  }, frameInterval * 1000);

  activeVideoTasks.set(taskId, timer);
}

// 导出活跃任务引用，供 stop 使用
export { activeVideoTasks };
