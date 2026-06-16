import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

interface SceneRow {
  id: string;
  name: string;
  description: string;
  category: string;
  is_enabled: boolean;
  created_at: string;
  updated_at: string | null;
}

interface SceneLabelRow {
  scene_id: string;
  label_id: string;
  labels: { id: string; name: string; category: string; color: string; description: string }[];
}

export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();
  const { searchParams } = new URL(request.url);
  const withLabels = searchParams.get('with_labels') === 'true';

  const { data: scenes, error } = await supabase
    .from('scenes')
    .select('*')
    .order('category', { ascending: true })
    .order('name', { ascending: true });

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  if (!withLabels || !scenes) {
    return NextResponse.json({ success: true, data: scenes });
  }

  // 获取所有场景的关联标签
  const sceneIds = (scenes as SceneRow[]).map((s) => s.id);
  const { data: sceneLabels } = await supabase
    .from('scene_labels')
    .select('scene_id, label_id, labels(id, name, category, color, description)')
    .in('scene_id', sceneIds);

  // 组装结果
  const labelMap = new Map<string, SceneLabelRow[]>();
  if (sceneLabels) {
    for (const sl of sceneLabels as unknown as SceneLabelRow[]) {
      if (!labelMap.has(sl.scene_id)) {
        labelMap.set(sl.scene_id, []);
      }
      labelMap.get(sl.scene_id)!.push(sl);
    }
  }

  const result = (scenes as SceneRow[]).map((scene) => ({
    ...scene,
    labels: (labelMap.get(scene.id) || []).map((sl) => sl.labels).flat(),
  }));

  return NextResponse.json({ success: true, data: result });
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();
  const body = await request.json();
  const { name, description, category, label_ids } = body;

  if (!name) {
    return NextResponse.json({ success: false, error: '场景名称不能为空' }, { status: 400 });
  }

  const { data: scene, error } = await supabase
    .from('scenes')
    .insert({
      name,
      description: description || '',
      category: category || '默认',
      is_enabled: true,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  // 关联标签
  if (label_ids && Array.isArray(label_ids) && label_ids.length > 0 && scene) {
    const sceneId = (scene as SceneRow).id;
    const rows = label_ids.map((labelId: string) => ({
      scene_id: sceneId,
      label_id: labelId,
    }));
    await supabase.from('scene_labels').insert(rows);
  }

  return NextResponse.json({ success: true, data: scene });
}

export async function PUT(request: NextRequest) {
  const supabase = getSupabaseClient();
  const body = await request.json();
  const { id, name, description, category, label_ids } = body;

  if (!id) {
    return NextResponse.json({ success: false, error: '场景ID不能为空' }, { status: 400 });
  }

  // 更新场景基本信息
  const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (name !== undefined) updateData.name = name;
  if (description !== undefined) updateData.description = description;
  if (category !== undefined) updateData.category = category;

  const { error: updateError } = await supabase
    .from('scenes')
    .update(updateData)
    .eq('id', id);

  if (updateError) {
    return NextResponse.json({ success: false, error: updateError.message }, { status: 500 });
  }

  // 更新标签绑定（如果提供了 label_ids）
  if (label_ids !== undefined && Array.isArray(label_ids)) {
    // 先删除旧的绑定
    await supabase.from('scene_labels').delete().eq('scene_id', id);
    // 插入新的绑定
    if (label_ids.length > 0) {
      const rows = label_ids.map((labelId: string) => ({
        scene_id: id,
        label_id: labelId,
      }));
      await supabase.from('scene_labels').insert(rows);
    }
  }

  return NextResponse.json({ success: true });
}
