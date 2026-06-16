import { NextResponse } from 'next/server';
import { getSupabaseCredentials } from '@/storage/database/supabase-client';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const credentials = getSupabaseCredentials();
    if (!credentials.url || !credentials.anonKey) {
      return NextResponse.json(
        { error: 'Supabase 配置不完整' },
        { status: 500 }
      );
    }
    return NextResponse.json({
      data: {
        url: credentials.url,
        anonKey: credentials.anonKey,
      },
    });
  } catch (error) {
    console.error('[auth/config] 获取配置失败:', error);
    return NextResponse.json(
      { error: '获取认证配置失败' },
      { status: 500 }
    );
  }
}
