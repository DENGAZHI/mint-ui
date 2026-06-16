import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

async function getSupabase() {
  const { getSupabaseClient } = await import('@/storage/database/supabase-client');
  return getSupabaseClient();
}

// GET /api/models - 获取模型列表
export async function GET(request: Request) {
  try {
    const supabase = await getSupabase();
    const { searchParams } = new URL(request.url);
    const enabled = searchParams.get('enabled');

    let query = supabase.from('models').select('*').order('is_default', { ascending: false }).order('created_at', { ascending: true });
    if (enabled === 'true') {
      query = query.eq('is_enabled', true);
    }

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json({ success: true, data: data || [] });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '获取模型列表失败';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

// POST /api/models - 创建模型
export async function POST(request: Request) {
  try {
    const supabase = await getSupabase();
    const body = await request.json();
    const { name, provider, model_id, description, is_multimodal, max_tokens, input_price_per_1k, output_price_per_1k, is_default, is_enabled, config } = body;

    if (!name || !model_id) {
      return NextResponse.json({ success: false, error: '模型名称和模型ID不能为空' }, { status: 400 });
    }

    // If setting as default, unset other defaults
    if (is_default) {
      await supabase.from('models').update({ is_default: false }).eq('is_default', true);
    }

    const { data, error } = await supabase.from('models').insert({
      name,
      provider: provider || 'doubao',
      model_id,
      description,
      is_multimodal: is_multimodal ?? true,
      max_tokens: max_tokens ?? 4096,
      input_price_per_1k: String(input_price_per_1k ?? 0),
      output_price_per_1k: String(output_price_per_1k ?? 0),
      is_default: is_default ?? false,
      is_enabled: is_enabled ?? true,
      config: config || {},
    }).select().single();

    if (error) throw error;
    return NextResponse.json({ success: true, data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '创建模型失败';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
