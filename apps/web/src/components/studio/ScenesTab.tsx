'use client';

import { ImagePlus, RefreshCw } from 'lucide-react';
import { MOTION_EFFECTS, type MotionEffect, type SceneDto } from '@viloop/shared';
import { Button } from '@/components/ui/Button';
import { TextArea } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { cn } from '@/lib/cn';
import { MOTION_EFFECT_LABEL } from '@/lib/labels';

export function ScenesTab({
  scenes,
  selectedId,
  busy,
  progress,
  musicVolume,
  onSelect,
  onPromptChange,
  onMotionChange,
  onUpload,
  onGenerateAll,
  onGenerateOne,
  onMusicVolume,
}: {
  scenes: SceneDto[];
  selectedId: string | null;
  busy: boolean;
  progress: number | null;
  musicVolume: number;
  onSelect: (sceneId: string) => void;
  onPromptChange: (sceneId: string, prompt: string) => void;
  onMotionChange: (sceneId: string, effect: MotionEffect) => void;
  onUpload: (sceneId: string, file: File) => void;
  onGenerateAll: () => void;
  onGenerateOne: (sceneId: string) => void;
  onMusicVolume: (volume: number) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button loading={busy} onClick={onGenerateAll}>
          <RefreshCw className="h-4 w-4" />
          Gerar cenas 9:16
        </Button>
        <label className="flex min-w-48 flex-1 flex-col gap-2 sm:max-w-64">
          <span className="flex justify-between text-[12px] text-mute">
            Trilha de fundo
            <span className="font-mono-tech text-dim">
              {Math.round(musicVolume * 100)}%
            </span>
          </span>
          <input
            type="range"
            min={0}
            max={0.4}
            step={0.01}
            value={musicVolume}
            onChange={(event) => onMusicVolume(Number(event.target.value))}
          />
        </label>
      </div>

      {progress !== null ? (
        <div>
          <div className="mb-1 flex justify-between font-mono-tech text-[11px] text-dim">
            <span>Geração de cenas</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-raised">
            <div className="h-full bg-accent" style={{ width: `${progress}%` }} />
          </div>
        </div>
      ) : null}

      {scenes.map((scene, index) => {
        const selected = scene.id === selectedId;
        return (
          <article
            key={scene.id}
            className={cn(
              'grid gap-3 rounded-lg border p-3 sm:grid-cols-[92px_1fr]',
              selected ? 'border-accent/60 bg-accent-soft' : 'border-line bg-[#0c0c0f]',
            )}
          >
            <button
              type="button"
              className="overflow-hidden rounded-md border border-line bg-black"
              onClick={() => onSelect(scene.id)}
            >
              {scene.mediaUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={scene.mediaUrl}
                  alt=""
                  className="aspect-[9/16] h-full w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[9/16] items-center justify-center text-[11px] text-faint">
                  9:16
                </div>
              )}
            </button>
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  className="text-left text-[13px] font-medium"
                  onClick={() => onSelect(scene.id)}
                >
                  <span className="font-mono-tech mr-2 text-[11px] text-dim">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  {scene.label}
                </button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onGenerateOne(scene.id)}
                >
                  Regerar
                </Button>
              </div>
              <TextArea
                value={scene.visualPrompt}
                onFocus={() => onSelect(scene.id)}
                onChange={(event) => onPromptChange(scene.id, event.target.value)}
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <Select
                  ariaLabel={`Movimento da cena ${index + 1}`}
                  value={scene.motionEffect}
                  onChange={(value) => onMotionChange(scene.id, value as MotionEffect)}
                  options={MOTION_EFFECTS.map((effect) => ({
                    value: effect,
                    label: MOTION_EFFECT_LABEL[effect],
                  }))}
                />
                <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-md border border-line bg-surface px-3 text-[13px] text-mute hover:text-ink">
                  <ImagePlus className="h-4 w-4" />
                  Upload de mídia
                  <input
                    type="file"
                    accept="image/*,video/*"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) onUpload(scene.id, file);
                      event.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
