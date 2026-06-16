'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { getSupabaseBrowserClient } from '@/lib/supabase-browser';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [appConfig, setAppConfig] = useState<{ name: string; icon_url: string } | null>(null);

  useEffect(() => {
    // Fetch auth config for app name and icon
    fetch('/api/auth/config')
      .then((res) => res.json())
      .then((data) => {
        if (data.name || data.icon_url) {
          setAppConfig({ name: data.name || '', icon_url: data.icon_url || '' });
        }
      })
      .catch(() => {});

    // Check if already logged in
    getSupabaseBrowserClient().then((supabase) => {
      supabase.auth.getSession().then(({ data: { session } }: { data: { session: unknown } }) => {
        if (session) {
          router.replace('/');
        }
      });
    });
  }, [router]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isRegister) {
      if (password !== confirmPassword) {
        setError('两次输入的密码不一致');
        return;
      }
      if (password.length < 6) {
        setError('密码至少6位');
        return;
      }
    }

    if (!email || !password) {
      setError('请填写邮箱和密码');
      return;
    }

    setLoading(true);

    try {
      const supabase = await getSupabaseBrowserClient();

      if (isRegister) {
        const { error: signUpError } = await supabase.auth.signUp({ email, password });
        if (signUpError) {
          setError(signUpError.message === 'User already registered'
            ? '该邮箱已注册，请直接登录'
            : signUpError.message);
          return;
        }
        // Auto confirm is on, sign in directly
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) {
          setError('注册成功但自动登录失败，请手动登录');
          setIsRegister(false);
          return;
        }
        router.replace('/');
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) {
          setError(signInError.message === 'Invalid login credentials'
            ? '邮箱或密码错误'
            : signInError.message);
          return;
        }
        router.replace('/');
      }
    } catch {
      setError('网络错误，请重试');
    } finally {
      setLoading(false);
    }
  }, [email, password, confirmPassword, isRegister, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#070A14] p-4">
      {/* Background effects */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[#7C5CFF]/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-[#69E7FF]/8 rounded-full blur-[120px]" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="bg-white/[0.06] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-8 shadow-2xl">
          {/* App Icon & Name */}
          <div className="flex flex-col items-center mb-8">
            {appConfig?.icon_url && (
              <div className="relative w-16 h-16 mb-4 rounded-2xl overflow-hidden">
                <Image
                  src={appConfig.icon_url}
                  alt="App Icon"
                  width={64}
                  height={64}
                  className="object-cover"
                  unoptimized
                />
              </div>
            )}
            <h1 className="text-xl font-semibold text-[#F7FAFF]">
              {appConfig?.name || 'SAIDA 算法调度平台'}
            </h1>
            <p className="text-sm text-[#9AA7C7] mt-1">
              {isRegister ? '创建账号' : '登录您的账号'}
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-4 p-3 bg-[#FF5757]/10 border border-[#FF5757]/20 rounded-lg text-[#FF5757] text-sm">
              {error}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div>
              <label className="block text-sm text-[#9AA7C7] mb-1.5">邮箱</label>
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(''); }}
                placeholder="请输入邮箱"
                className="w-full px-4 py-3 bg-white/[0.06] border border-white/[0.08] rounded-lg text-[#F7FAFF] placeholder-[#9AA7C7]/50 focus:outline-none focus:border-[#7C5CFF]/50 focus:ring-1 focus:ring-[#7C5CFF]/30 transition-colors"
                disabled={loading}
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm text-[#9AA7C7] mb-1.5">密码</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(''); }}
                  placeholder="请输入密码"
                  className="w-full px-4 py-3 pr-12 bg-white/[0.06] border border-white/[0.08] rounded-lg text-[#F7FAFF] placeholder-[#9AA7C7]/50 focus:outline-none focus:border-[#7C5CFF]/50 focus:ring-1 focus:ring-[#7C5CFF]/30 transition-colors"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9AA7C7] hover:text-[#F7FAFF] transition-colors"
                >
                  {showPassword ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  )}
                </button>
              </div>
            </div>

            {/* Confirm Password (register only) */}
            {isRegister && (
              <div>
                <label className="block text-sm text-[#9AA7C7] mb-1.5">确认密码</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
                  placeholder="请再次输入密码"
                  className="w-full px-4 py-3 bg-white/[0.06] border border-white/[0.08] rounded-lg text-[#F7FAFF] placeholder-[#9AA7C7]/50 focus:outline-none focus:border-[#7C5CFF]/50 focus:ring-1 focus:ring-[#7C5CFF]/30 transition-colors"
                  disabled={loading}
                />
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#7C5CFF] hover:bg-[#7C5CFF]/80 disabled:opacity-50 text-white font-medium rounded-lg transition-colors"
            >
              {loading ? '处理中...' : isRegister ? '注册' : '登录'}
            </button>
          </form>

          {/* Toggle Login/Register */}
          <div className="mt-6 text-center text-sm text-[#9AA7C7]">
            {isRegister ? (
              <>
                已有账号？{' '}
                <button
                  onClick={() => { setIsRegister(false); setError(''); }}
                  className="text-[#69E7FF] hover:underline"
                >
                  去登录
                </button>
              </>
            ) : (
              <>
                还没有账号？{' '}
                <button
                  onClick={() => { setIsRegister(true); setError(''); }}
                  className="text-[#69E7FF] hover:underline"
                >
                  去注册
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
