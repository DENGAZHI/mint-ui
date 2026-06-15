// GET /api/history - 查询任务历史
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const taskType = searchParams.get("task_type");
    const page = parseInt(searchParams.get("page") || "1", 10);
    const pageSize = parseInt(searchParams.get("page_size") || "20", 10);

    const client = getSupabaseClient();

    let query = client
      .from("tasks")
      .select("id, task_type, status, protocol_type, stream_url, frame_interval, dag_config, created_at, updated_at, stopped_at")
      .order("created_at", { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);

    if (taskType) {
      query = query.eq("task_type", taskType);
    }

    const { data, error } = await query;
    if (error) throw new Error(`查询任务历史失败: ${error.message}`);

    // 获取总数
    let countQuery = client.from("tasks").select("*", { count: "exact", head: true });
    if (taskType) {
      countQuery = countQuery.eq("task_type", taskType);
    }
    const { count, error: countError } = await countQuery;
    if (countError) throw new Error(`查询任务总数失败: ${countError.message}`);

    return NextResponse.json({
      success: true,
      data: {
        tasks: data,
        total: count || 0,
        page,
        page_size: pageSize,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
