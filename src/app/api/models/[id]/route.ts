import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

async function getSupabase() {
  const { getSupabaseClient } = await import('@/storage/database/supabase-client');
  return getSupabaseClient();
}

// PUT /api/models/[id] - 更新模型
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const supabase = await getSupabase();
    const { id } = await params;
    const body = await request.json();
    const { name, provider, model_id, description, is_multimodal, max_tokens, input_price_per_1k, output_price_per_1k, is_default, is_enabled, config } = body;

    // If setting as default, unset other defaults
    if (is_default) {
      await supabase.from('models').update({ is_default: false }).eq('is_default', true);
    }

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (provider !== undefined) updateData.provider = provider;
    if (model_id !== undefined) updateData.model_id = model_id;
    if (description !== undefined) updateData.description = description;
    if (is_multimodal !== undefined) updateData.is_multimodal = is_multimodal;
    if (max_tokens !== undefined) updateData.max_tokens = max_tokens;
    if (input_price_per_1k !== undefined) updateData.input_price_per_1k = String(input_price_per_1k);
    if (output_price_per_1k !== undefined) updateData.output_price_per_1k = String(output_price_per_1k);
    if (is_default !== undefined) updateData.is_default = is_default;
    if (is_enabled !== undefined) updateData.is_enabled = is_enabled;
    if (config !== undefined) updateData.config = config;
    updateData.updated_at = new Date().toISOString();

    const { data, error } = await supabase.from('models').update(updateData).eq('id', id).select().single();
    if (error) throw error;

    return NextResponse.json({ success: true, data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '更新模型失败';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

// DELETE /api/models/[id] - 删除模型
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const supabase = await getSupabase();
    const { id } = await params;

    const { error } = await supabase.from('models').delete().eq('id', id);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '删除模型失败';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
