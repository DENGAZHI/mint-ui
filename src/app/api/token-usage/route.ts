import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

async function getSupabase() {
  const { getSupabaseClient } = await import('@/storage/database/supabase-client');
  return getSupabaseClient();
}

// GET /api/token-usage - 获取Token消耗统计
export async function GET(request: Request) {
  try {
    const supabase = await getSupabase();
    const { searchParams } = new URL(request.url);
    const model_id = searchParams.get('model_id');
    const task_id = searchParams.get('task_id');
    const days = parseInt(searchParams.get('days') || '30');
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('page_size') || '20');

    const since = new Date();
    since.setDate(since.getDate() - days);

    let query = supabase
      .from('token_usage')
      .select('*', { count: 'exact' })
      .gte('created_at', since.toISOString())
      .order('created_at', { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);

    if (model_id) {
      query = query.eq('model_id', model_id);
    }
    if (task_id) {
      query = query.eq('task_id', task_id);
    }

    const { data, error, count } = await query;
    if (error) throw error;

    // 汇总统计
    const { data: summary, error: summaryError } = await supabase
      .from('token_usage')
      .select('total_tokens, total_cost, model_name, input_tokens, output_tokens, input_cost, output_cost, image_count')
      .gte('created_at', since.toISOString());

    if (summaryError) throw summaryError;

    const stats = {
      total_requests: summary?.length || 0,
      total_input_tokens: summary?.reduce((s: number, r: Record<string, unknown>) => s + (Number(r.input_tokens) || 0), 0) || 0,
      total_output_tokens: summary?.reduce((s: number, r: Record<string, unknown>) => s + (Number(r.output_tokens) || 0), 0) || 0,
      total_tokens: summary?.reduce((s: number, r: Record<string, unknown>) => s + (Number(r.total_tokens) || 0), 0) || 0,
      total_input_cost: summary?.reduce((s: number, r: Record<string, unknown>) => s + (Number(r.input_cost) || 0), 0) || 0,
      total_output_cost: summary?.reduce((s: number, r: Record<string, unknown>) => s + (Number(r.output_cost) || 0), 0) || 0,
      total_cost: summary?.reduce((s: number, r: Record<string, unknown>) => s + (Number(r.total_cost) || 0), 0) || 0,
      total_images: summary?.reduce((s: number, r: Record<string, unknown>) => s + (Number(r.image_count) || 0), 0) || 0,
      by_model: {} as Record<string, { count: number; tokens: number; cost: number }>,
    };

    // 按模型分组
    for (const r of (summary || [])) {
      const mn = (r.model_name as string) || 'unknown';
      if (!stats.by_model[mn]) stats.by_model[mn] = { count: 0, tokens: 0, cost: 0 };
      stats.by_model[mn].count += 1;
      stats.by_model[mn].tokens += Number(r.total_tokens) || 0;
      stats.by_model[mn].cost += Number(r.total_cost) || 0;
    }

    return NextResponse.json({
      success: true,
      data: {
        records: data || [],
        total: count || 0,
        page,
        page_size: pageSize,
        stats,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '获取Token统计失败';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
