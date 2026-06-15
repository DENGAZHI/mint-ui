import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export async function GET() {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('labels')
    .select('*')
    .order('category', { ascending: true })
    .order('name', { ascending: true });

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ success: true, data });
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();
  const body = await request.json();
  const { name, description, category, color, parent_id, is_enabled } = body;

  if (!name || !category) {
    return NextResponse.json({ success: false, error: '标签名称和类别不能为空' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('labels')
    .insert({
      name,
      description: description || '',
      category,
      color: color || '#7C5CFF',
      parent_id: parent_id || null,
      is_enabled: is_enabled !== undefined ? is_enabled : true,
    })
    .select()
    .single();

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json({ success: false, error: '标签名称已存在' }, { status: 409 });
    }
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ success: true, data });
}
