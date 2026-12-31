'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';
import { Field, TextInput } from '@/components/ui/Field';
import { useAuth } from '@/lib/auth-context';
import { DEMO_EMAIL, DEMO_PASSWORD } from '@/lib/api';
import { ApiError } from '@/lib/api';

export function AuthScreen({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const { login, register, apiMode } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        await register({ email, password, name });
      }
      router.push('/dashboard');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Não foi possível entrar.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-[440px] rounded-xl border border-white/[0.09] bg-surface">
        <div className="border-b border-line bg-header px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <Logo />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#17171a] px-2.5 py-1 text-[11px] text-mute">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              Acesso antecipado
            </span>
          </div>
        </div>
        <form className="flex flex-col gap-4 px-5 py-5" onSubmit={onSubmit}>
          <div>
            <h1 className="text-[24px] font-semibold tracking-[-0.03em]">
              {mode === 'login' ? 'Entrar no estúdio' : 'Criar conta'}
            </h1>
            <p className="mt-2 text-[13px] leading-5 text-mute">
              Roteiro, voz, cenas 9:16 e legendas no mesmo fluxo.
            </p>
          </div>

          {mode === 'register' ? (
            <Field label="Nome">
              <TextInput
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Como devemos te chamar"
                autoComplete="name"
              />
            </Field>
          ) : null}

          <Field label="E-mail">
            <TextInput
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="voce@canal.com"
              autoComplete="email"
            />
          </Field>
          <Field label="Senha" hint={mode === 'register' ? 'Mínimo de 6 caracteres.' : undefined}>
            <TextInput
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </Field>

          {error ? (
            <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger">
              {error}
            </p>
          ) : null}

          <Button type="submit" loading={loading} className="w-full">
            {mode === 'login' ? 'Entrar' : 'Criar conta'}
          </Button>

          <p className="text-center text-[13px] text-mute">
            {mode === 'login' ? 'Ainda não tem conta?' : 'Já tem conta?'}{' '}
            <Link
              href={mode === 'login' ? '/register' : '/login'}
              className="text-ink underline-offset-4 hover:underline"
            >
              {mode === 'login' ? 'Cadastre-se' : 'Entrar'}
            </Link>
          </p>

          {apiMode === 'fallback' && mode === 'login' ? (
            <p className="rounded-md border border-line bg-[#0c0c0f] px-3 py-2 font-mono-tech text-[11px] leading-5 text-dim">
              Demo local · {DEMO_EMAIL} · {DEMO_PASSWORD}
            </p>
          ) : null}
        </form>
      </div>
    </div>
  );
}
