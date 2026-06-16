import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

async function getSupabase() {
  const { getSupabaseClient } = await import('@/storage/database/supabase-client');
  return getSupabaseClient();
}

// PUT /api/scenes/[id] - 更新场景（含标签绑定）
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const supabase = await getSupabase();
    const { id } = await params;
    const body = await request.json();
    const { name, description, category, is_enabled, label_ids } = body;

    // 更新场景基本信息
    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (category !== undefined) updateData.category = category;
    if (is_enabled !== undefined) updateData.is_enabled = is_enabled;
    updateData.updated_at = new Date().toISOString();

    const { data, error } = await supabase.from('scenes').update(updateData).eq('id', id).select().single();
    if (error) throw error;

    // 如果传入了 label_ids，更新标签绑定
    if (label_ids !== undefined && Array.isArray(label_ids)) {
      // 先删除旧的绑定
      const { error: deleteError } = await supabase.from('scene_labels').delete().eq('scene_id', id);
      if (deleteError) throw deleteError;

      // 插入新的绑定
      if (label_ids.length > 0) {
        const bindings = label_ids.map((labelId: string) => ({
          scene_id: id,
          label_id: labelId,
        }));
        const { error: insertError } = await supabase.from('scene_labels').insert(bindings);
        if (insertError) throw insertError;
      }

      // 更新场景的 label_ids 字段
      await supabase.from('scenes').update({ label_ids: label_ids }).eq('id', id);
    }

    // 查询更新后的场景（含标签）
    const { data: updatedScene, error: fetchError } = await supabase
      .from('scenes')
      .select('*, labels:scene_labels(label_id:id, labels(*))')
      .eq('id', id)
      .single();

    if (fetchError) {
      // 如果关联查询失败，返回基本信息
      return NextResponse.json({ success: true, data });
    }

    // 重构 labels 结构
    const scene = { ...updatedScene };
    if (updatedScene?.labels) {
      scene.labels = updatedScene.labels.map(
        (sl: Record<string, unknown>) => sl.labels
      ).filter(Boolean);
    }

    return NextResponse.json({ success: true, data: scene });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '更新场景失败';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

// DELETE /api/scenes/[id] - 删除场景
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const supabase = await getSupabase();
    const { id } = await params;

    // 先删除标签绑定
    await supabase.from('scene_labels').delete().eq('scene_id', id);

    // 删除场景
    const { error } = await supabase.from('scenes').delete().eq('id', id);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '删除场景失败';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
