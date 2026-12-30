import { VIDEO_DEFAULTS } from '@viloop/shared';
import { Clapperboard } from 'lucide-react';

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-purple-400">
        <Clapperboard className="h-6 w-6" />
      </div>
      <h1 className="text-3xl font-semibold tracking-tight text-zinc-50">
        Viloop Studio
      </h1>
      <p className="max-w-md text-sm text-zinc-400">
        Monorepo inicializado ({VIDEO_DEFAULTS.width}×{VIDEO_DEFAULTS.height} @{' '}
        {VIDEO_DEFAULTS.fps}fps).
      </p>
    </main>
  );
}
