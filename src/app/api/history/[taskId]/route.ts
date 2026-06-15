// GET /api/history/[taskId] - 查询任务详情（含检测结果）
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const client = getSupabaseClient();

    // 查询任务
    const { data: task, error: taskError } = await client
      .from("tasks")
      .select("*")
      .eq("id", taskId)
      .maybeSingle();

    if (taskError) throw new Error(`查询任务失败: ${taskError.message}`);
    if (!task) return NextResponse.json({ success: false, error: "任务不存在" }, { status: 404 });

    // 查询检测结果
    const { data: results, error: resultsError } = await client
      .from("results")
      .select("id, frame_index, timestamp, algorithm_name, detection_result, annotated_image")
      .eq("task_id", taskId)
      .order("frame_index", { ascending: true })
      .limit(100);

    if (resultsError) throw new Error(`查询结果失败: ${resultsError.message}`);

    return NextResponse.json({
      success: true,
      data: {
        task,
        results,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
