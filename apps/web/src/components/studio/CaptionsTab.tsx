'use client';

import { CAPTION_PRESETS, type CaptionConfig, type SceneDto } from '@viloop/shared';
import { Field, TextInput } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { cn } from '@/lib/cn';
import { CAPTION_PRESET_LABEL } from '@/lib/labels';

const HIGHLIGHTS = ['#A855F7', '#FACC15', '#22D3EE', '#FAFAFA'];

export function CaptionsTab({
  config,
  scenes,
  selectedId,
  onConfigChange,
  onSelect,
  onWordChange,
}: {
  config: CaptionConfig;
  scenes: SceneDto[];
  selectedId: string | null;
  onConfigChange: (config: CaptionConfig) => void;
  onSelect: (sceneId: string) => void;
  onWordChange: (sceneId: string, index: number, word: string) => void;
}) {
  const selected = scenes.find((scene) => scene.id === selectedId) ?? scenes[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Preset">
          <Select
            ariaLabel="Preset de legenda"
            value={config.preset}
            onChange={(preset) =>
              onConfigChange({
                ...config,
                preset: preset as CaptionConfig['preset'],
              })
            }
            options={CAPTION_PRESETS.map((preset) => ({
              value: preset,
              label: CAPTION_PRESET_LABEL[preset],
            }))}
          />
        </Field>
        <Field label="Cor de destaque">
          <div className="flex h-10 items-center gap-2">
            {HIGHLIGHTS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Cor ${color}`}
                className={cn(
                  'h-7 w-7 rounded-full border',
                  config.highlightColor === color
                    ? 'border-ink'
                    : 'border-white/20',
                )}
                style={{ background: color }}
                onClick={() => onConfigChange({ ...config, highlightColor: color })}
              />
            ))}
            <TextInput
              value={config.highlightColor}
              onChange={(event) =>
                onConfigChange({ ...config, highlightColor: event.target.value })
              }
              className="font-mono-tech h-10"
            />
          </div>
        </Field>
      </div>

      <label className="flex flex-col gap-2">
        <span className="flex justify-between text-[12px] text-mute">
          Posição vertical
          <span className="font-mono-tech text-dim">{config.positionY}%</span>
        </span>
        <input
          type="range"
          min={55}
          max={88}
          step={1}
          value={config.positionY}
          onChange={(event) =>
            onConfigChange({ ...config, positionY: Number(event.target.value) })
          }
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="flex justify-between text-[12px] text-mute">
          Tamanho da fonte
          <span className="font-mono-tech text-dim">{config.fontSize}px</span>
        </span>
        <input
          type="range"
          min={40}
          max={84}
          step={2}
          value={config.fontSize}
          onChange={(event) =>
            onConfigChange({ ...config, fontSize: Number(event.target.value) })
          }
        />
      </label>

      <div className="flex flex-wrap gap-2">
        {scenes.map((scene, index) => (
          <button
            key={scene.id}
            type="button"
            onClick={() => onSelect(scene.id)}
            className={cn(
              'rounded-md border px-2.5 py-1 text-[12px]',
              scene.id === selected?.id
                ? 'border-accent bg-accent text-ink'
                : 'border-line text-mute hover:text-ink',
            )}
          >
            <span className="font-mono-tech mr-1 opacity-70">
              {String(index + 1).padStart(2, '0')}
            </span>
            {scene.label}
          </button>
        ))}
      </div>

      {selected ? (
        <div className="rounded-lg border border-line bg-[#0c0c0f] p-3">
          <p className="mb-3 text-[13px] text-mute">
            Corrija a grafia sem regenerar o áudio. Os timestamps permanecem.
          </p>
          <div className="flex flex-wrap gap-2">
            {(selected.timestamps ?? []).map((item, index) => (
              <input
                key={`${selected.id}-${index}`}
                value={item.word}
                onChange={(event) =>
                  onWordChange(selected.id, index, event.target.value)
                }
                className="h-8 min-w-24 rounded-md border border-line bg-surface px-2 font-mono-tech text-[12px] text-ink outline-none focus:border-accent/70"
                style={{ width: `${Math.max(96, item.word.length * 10 + 24)}px` }}
              />
            ))}
            {(selected.timestamps ?? []).length === 0 ? (
              <p className="text-[12px] text-faint">
                Gere a narração para editar as palavras sincronizadas.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
