// GET /api/algorithms - 获取算法列表
// POST /api/algorithms - 创建算法
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { getAllAlgorithms, registerAlgorithm, BaseAlgorithm } from "@/lib/algorithms";

export async function GET() {
  try {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("algorithms")
      .select("id, name, algorithm_type, input_format, output_schema, run_mode, priority, is_enabled, description, created_at")
      .order("priority", { ascending: false });

    if (error) throw new Error(`查询算法列表失败: ${error.message}`);
    return NextResponse.json({ success: true, data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, algorithm_type, input_format, output_schema, run_mode, priority, description } = body;

    if (!name) {
      return NextResponse.json({ success: false, error: "算法名称不能为空" }, { status: 400 });
    }

    const client = getSupabaseClient();
    const { data, error } = await client
      .from("algorithms")
      .insert({
        name,
        algorithm_type: algorithm_type || "低点",
        input_format: input_format || "图片",
        output_schema,
        run_mode: run_mode || "按需调用",
        priority: priority || 0,
        is_enabled: true,
        description,
      })
      .select()
      .maybeSingle();

    if (error) throw new Error(`创建算法失败: ${error.message}`);
    return NextResponse.json({ success: true, data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
