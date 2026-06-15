// POST /api/video/stop/[taskId] - 停止视频流任务
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { wsManager } from "@/lib/websocket/manager";
import { simulateGBBye } from "@/lib/video/gb28181-sim";
import { activeVideoTasks } from "@/app/api/video/start/route";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const client = getSupabaseClient();

    // 获取任务信息
    const { data: task, error: taskError } = await client
      .from("tasks")
      .select("id, status, protocol_type, gb_params")
      .eq("id", taskId)
      .maybeSingle();

    if (taskError) throw new Error(`查询任务失败: ${taskError.message}`);
    if (!task) return NextResponse.json({ success: false, error: "任务不存在" }, { status: 404 });
    if (task.status !== "running") {
      return NextResponse.json({ success: false, error: "任务未在运行中" }, { status: 400 });
    }

    // 清除定时器
    const timer = activeVideoTasks.get(taskId);
    if (timer) {
      clearInterval(timer);
      activeVideoTasks.delete(taskId);
    }

    // 更新任务状态
    await client.from("tasks").update({
      status: "stopped",
      stopped_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("id", taskId);

    // 通知 WebSocket 客户端
    wsManager.broadcastStatus(taskId, "stopped");
    wsManager.clearCache(taskId);

    // 如果是国标任务，模拟 BYE 信令
    let gbByeLog: string[] | undefined;
    if (task.protocol_type === "gb28181" && task.gb_params) {
      const gbParams = task.gb_params as { device_id: string; channel_id: string };
      gbByeLog = simulateGBBye(gbParams.device_id, gbParams.channel_id);
    }

    return NextResponse.json({
      success: true,
      data: {
        task_id: taskId,
        status: "stopped",
        gb_bye_log: gbByeLog,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
