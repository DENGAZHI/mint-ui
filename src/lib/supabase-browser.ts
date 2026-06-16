'use client';

import { createClient, SupabaseClient } from '@supabase/supabase-js';

let browserClient: SupabaseClient | null = null;

interface AuthConfig {
  url: string;
  anonKey: string;
}

/**
 * 获取 Supabase Auth 配置（从 /api/auth/config 接口获取）
 */
async function getAuthConfig(): Promise<AuthConfig> {
  const res = await fetch('/api/auth/config');
  if (!res.ok) {
    throw new Error('获取认证配置失败');
  }
  const { data } = await res.json();
  return data as AuthConfig;
}

/**
 * 获取 Supabase Browser 客户端（带重试）
 */
export async function getSupabaseBrowserClient(): Promise<SupabaseClient> {
  if (browserClient) return browserClient;

  const config = await getAuthConfig();
  browserClient = createClient(config.url, config.anonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });

  return browserClient;
}

/**
 * 带重试的获取 Supabase Browser 客户端
 */
export async function getSupabaseBrowserClientWithRetry(retries = 3): Promise<SupabaseClient> {
  for (let i = 0; i < retries; i++) {
    try {
      return await getSupabaseBrowserClient();
    } catch (error) {
      if (i === retries - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  throw new Error('获取 Supabase 客户端失败');
}
