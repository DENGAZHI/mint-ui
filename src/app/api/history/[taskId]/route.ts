// GET /api/history/[taskId] - 查询任务详情（含检测结果和原图）
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const client = getSupabaseClient();

    // 查询任务基本信息
    const { data: task, error: taskError } = await client
      .from("tasks")
      .select("*")
      .eq("id", taskId)
      .single();

    if (taskError || !task) {
      return NextResponse.json(
        { success: false, error: "任务不存在" },
        { status: 404 }
      );
    }

    // 查询该任务的所有检测结果
    const { data: results, error: resultsError } = await client
      .from("results")
      .select("id, frame_index, detection_result, original_image, created_at")
      .eq("task_id", taskId)
      .order("frame_index", { ascending: true });

    if (resultsError) {
      throw new Error(`查询检测结果失败: ${resultsError.message}`);
    }

    // 构造返回数据
    const taskResults = (results || []).map((r: {
      id: string;
      frame_index: number | null;
      detection_result: {
        scene_type?: string;
        scene_description?: string;
        objects?: { label: string; confidence: number; bbox: { x: number; y: number; width: number; height: number }; attributes?: string; color?: string }[];
        alerts?: string[];
        matched_labels?: string[];
        is_keyframe?: boolean;
        keyframe_reason?: string;
        timestamp?: number;
        environment?: string;
        analysis?: string;
        output_mode?: string;
      } | null;
      original_image: string | null;
      created_at: string;
    }) => ({
      id: r.id,
      index: r.frame_index ?? 0,
      original_image: r.original_image || "",
      scene_type: r.detection_result?.scene_type,
      scene_description: r.detection_result?.scene_description,
      environment: r.detection_result?.environment,
      analysis: r.detection_result?.analysis,
      output_mode: r.detection_result?.output_mode,
      objects: r.detection_result?.objects || [],
      alerts: r.detection_result?.alerts || [],
      matched_labels: r.detection_result?.matched_labels || [],
      is_keyframe: r.detection_result?.is_keyframe || false,
      keyframe_reason: r.detection_result?.keyframe_reason || '',
      timestamp: r.detection_result?.timestamp ?? 0,
      created_at: r.created_at,
    }));

    return NextResponse.json({
      success: true,
      data: {
        task,
        results: taskResults,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

// DELETE /api/history/[taskId] - 删除任务及其结果
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const client = getSupabaseClient();

    // Delete results first (foreign key)
    await client.from("results").delete().eq("task_id", taskId);
    // Delete task
    const { error } = await client.from("tasks").delete().eq("id", taskId);
    if (error) throw new Error(`删除任务失败: ${error.message}`);

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
