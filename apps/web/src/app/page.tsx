'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';

export default function HomePage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    router.replace(user ? '/dashboard' : '/login');
  }, [loading, router, user]);

  return (
    <main className="flex min-h-screen items-center justify-center text-[13px] text-mute">
      Abrindo o estúdio…
    </main>
  );
}
