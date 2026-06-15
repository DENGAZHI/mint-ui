// PUT /api/algorithms/[id] - 更新算法
// DELETE /api/algorithms/[id] - 删除算法
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const client = getSupabaseClient();

    const updateFields: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.name !== undefined) updateFields.name = body.name;
    if (body.algorithm_type !== undefined) updateFields.algorithm_type = body.algorithm_type;
    if (body.input_format !== undefined) updateFields.input_format = body.input_format;
    if (body.output_schema !== undefined) updateFields.output_schema = body.output_schema;
    if (body.run_mode !== undefined) updateFields.run_mode = body.run_mode;
    if (body.priority !== undefined) updateFields.priority = body.priority;
    if (body.is_enabled !== undefined) updateFields.is_enabled = body.is_enabled;
    if (body.description !== undefined) updateFields.description = body.description;

    const { data, error } = await client
      .from("algorithms")
      .update(updateFields)
      .eq("id", id)
      .select()
      .maybeSingle();

    if (error) throw new Error(`更新算法失败: ${error.message}`);
    return NextResponse.json({ success: true, data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const client = getSupabaseClient();

    const { error } = await client.from("algorithms").delete().eq("id", id);
    if (error) throw new Error(`删除算法失败: ${error.message}`);

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
