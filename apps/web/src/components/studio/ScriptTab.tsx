'use client';

import { ChevronDown, ChevronUp, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { SceneDto } from '@viloop/shared';
import { Button } from '@/components/ui/Button';
import { TextArea } from '@/components/ui/Field';
import { cn } from '@/lib/cn';

export function ScriptTab({
  scenes,
  selectedId,
  busy,
  onSelect,
  onChangeText,
  onRewrite,
  onRewriteAll,
  onAdd,
  onRemove,
  onMove,
}: {
  scenes: SceneDto[];
  selectedId: string | null;
  busy: boolean;
  onSelect: (sceneId: string) => void;
  onChangeText: (sceneId: string, text: string) => void;
  onRewrite: (sceneId: string) => void;
  onRewriteAll: () => void;
  onAdd: () => void;
  onRemove: (sceneId: string) => void;
  onMove: (sceneId: string, direction: -1 | 1) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-mute">
          Clique em um bloco para saltar o preview até o corte.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" loading={busy} onClick={onRewriteAll}>
            <Sparkles className="h-3.5 w-3.5" />
            Reescrever roteiro
          </Button>
          <Button size="sm" variant="secondary" onClick={onAdd}>
            <Plus className="h-3.5 w-3.5" />
            Bloco
          </Button>
        </div>
      </div>

      {scenes.map((scene, index) => {
        const selected = scene.id === selectedId;
        return (
          <article
            key={scene.id}
            className={cn(
              'rounded-lg border bg-[#0c0c0f] p-3',
              selected ? 'border-accent/60' : 'border-line',
            )}
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <button
                type="button"
                className="flex min-w-0 items-center gap-2 text-left"
                onClick={() => onSelect(scene.id)}
              >
                <span className="font-mono-tech text-[11px] text-dim">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="text-[13px] font-medium">{scene.label}</span>
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Mover para cima"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-mute hover:bg-white/[0.04] hover:text-ink"
                  onClick={() => onMove(scene.id, -1)}
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Mover para baixo"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-mute hover:bg-white/[0.04] hover:text-ink"
                  onClick={() => onMove(scene.id, 1)}
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Reescrever bloco"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-mute hover:bg-white/[0.04] hover:text-ink"
                  onClick={() => onRewrite(scene.id)}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Remover bloco"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-mute hover:bg-danger/10 hover:text-danger"
                  onClick={() => onRemove(scene.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <TextArea
              value={scene.narrationText}
              onFocus={() => onSelect(scene.id)}
              onChange={(event) => onChangeText(scene.id, event.target.value)}
            />
          </article>
        );
      })}
    </div>
  );
}
