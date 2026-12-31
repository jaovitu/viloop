'use client';

import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Fechar"
        className="absolute inset-0 bg-black/70"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="relative z-10 w-full max-w-xl rounded-lg border border-line bg-surface"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-4">
          <div>
            <h2 id="modal-title" className="text-[16px] font-semibold tracking-[-0.02em]">
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-[13px] text-mute">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Fechar modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-mute hover:bg-white/[0.04] hover:text-ink"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-4 py-4">{children}</div>
      </div>
    </div>
  );
}
