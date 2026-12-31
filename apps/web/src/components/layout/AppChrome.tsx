'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { LogOut } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { useAuth } from '@/lib/auth-context';

export function AppChrome({
  title,
  meta,
  actions,
  children,
}: {
  title: string;
  meta?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { user, logout, apiMode } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="sticky top-0 z-30 border-b border-line bg-[#09090b]/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <Link href="/dashboard" aria-label="Viloop — Dashboard">
              <Logo />
            </Link>
            <span className="hidden h-4 w-px bg-white/[0.08] sm:block" />
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-[13px] font-medium text-ink">{title}</p>
              {meta ? (
                <p className="font-mono-tech truncate text-[11px] text-dim">{meta}</p>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {actions}
            {user ? (
              <div className="hidden items-center gap-3 md:flex">
                <span className="font-mono-tech rounded border border-line bg-raised px-2 py-1 text-[11px] text-mute">
                  {user.credits} créditos
                </span>
                <span className="max-w-40 truncate text-[12px] text-mute">{user.email}</span>
              </div>
            ) : null}
            {user ? (
              <button
                type="button"
                onClick={logout}
                className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[12px] text-mute hover:bg-white/[0.04] hover:text-ink"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair
              </button>
            ) : null}
          </div>
        </div>
        {apiMode === 'fallback' ? (
          <div className="border-t border-line bg-[#111113] px-4 py-2 text-center text-[12px] text-mute sm:px-6">
            API indisponível. O estúdio está em modo local, com os mesmos contratos e
            progresso de jobs simulados.
          </div>
        ) : null}
      </header>
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
