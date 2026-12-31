'use client';

import { Mic, Play } from 'lucide-react';
import type { SceneDto, VoiceOption } from '@viloop/shared';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { cn } from '@/lib/cn';
import { formatDurationMs } from '@/lib/labels';

export function VoiceTab({
  voices,
  voiceId,
  speed,
  language,
  scenes,
  selectedId,
  busy,
  progress,
  onVoiceChange,
  onSpeedChange,
  onSelect,
  onGenerateAll,
  onGenerateOne,
}: {
  voices: VoiceOption[];
  voiceId: string;
  speed: number;
  language: string;
  scenes: SceneDto[];
  selectedId: string | null;
  busy: boolean;
  progress: number | null;
  onVoiceChange: (voiceId: string) => void;
  onSpeedChange: (speed: number) => void;
  onSelect: (sceneId: string) => void;
  onGenerateAll: () => void;
  onGenerateOne: (sceneId: string) => void;
}) {
  const filtered = voices.filter((voice) => !language || voice.language === language);
  const options = (filtered.length > 0 ? filtered : voices).map((voice) => ({
    value: voice.id,
    label: `${voice.name} · ${voice.tone}`,
    hint: voice.language,
  }));

  function previewVoice() {
    const voice = voices.find((item) => item.id === voiceId);
    if (voice?.previewUrl) {
      void new Audio(voice.previewUrl).play();
      return;
    }
    const firstAudio = scenes.find((scene) => scene.audioUrl)?.audioUrl;
    if (firstAudio) {
      void new Audio(firstAudio).play();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <Select
          ariaLabel="Voz"
          value={voiceId}
          onChange={onVoiceChange}
          options={
            options.length > 0
              ? options
              : [{ value: '', label: 'Nenhuma voz disponível' }]
          }
        />
        <Button variant="secondary" onClick={previewVoice}>
          <Play className="h-3.5 w-3.5" />
          Ouvir preview
        </Button>
      </div>

      <label className="flex flex-col gap-2">
        <span className="flex items-center justify-between text-[12px] text-mute">
          Ritmo da narração
          <span className="font-mono-tech text-dim">{speed.toFixed(2)}x</span>
        </span>
        <input
          type="range"
          min={0.8}
          max={1.25}
          step={0.05}
          value={speed}
          onChange={(event) => onSpeedChange(Number(event.target.value))}
        />
      </label>

      <Button loading={busy} onClick={onGenerateAll}>
        <Mic className="h-4 w-4" />
        Gerar narração de todos os blocos
      </Button>

      {progress !== null ? (
        <div>
          <div className="mb-1 flex justify-between font-mono-tech text-[11px] text-dim">
            <span>Síntese</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-raised">
            <div className="h-full bg-accent" style={{ width: `${progress}%` }} />
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        {scenes.map((scene, index) => (
          <button
            key={scene.id}
            type="button"
            onClick={() => onSelect(scene.id)}
            className={cn(
              'flex items-center justify-between gap-3 rounded-lg border px-3 py-3 text-left',
              scene.id === selectedId ? 'border-accent/60 bg-accent-soft' : 'border-line bg-[#0c0c0f]',
            )}
          >
            <div className="min-w-0">
              <p className="text-[13px] font-medium">
                <span className="font-mono-tech mr-2 text-[11px] text-dim">
                  {String(index + 1).padStart(2, '0')}
                </span>
                {scene.label}
              </p>
              <p className="mt-1 truncate text-[12px] text-mute">{scene.narrationText}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono-tech text-[11px] text-dim">
                {scene.durationMs ? formatDurationMs(scene.durationMs) : 'sem áudio'}
              </span>
              <span
                role="button"
                tabIndex={0}
                className="rounded-md border border-line px-2 py-1 text-[11px] text-mute hover:text-ink"
                onClick={(event) => {
                  event.stopPropagation();
                  onGenerateOne(scene.id);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.stopPropagation();
                    onGenerateOne(scene.id);
                  }
                }}
              >
                Gerar
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
