import type { MotionEffect, ProjectStatus } from '@viloop/shared';

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  DRAFT: 'Rascunho',
  GENERATING: 'Gerando',
  READY: 'Pronto',
  RENDERING: 'Renderizando',
  COMPLETED: 'Concluído',
  FAILED: 'Erro',
};

export const MOTION_EFFECT_LABEL: Record<MotionEffect, string> = {
  ZOOM_IN: 'Zoom-in suave',
  ZOOM_OUT: 'Zoom-out suave',
  ZOOM_THROUGH: 'Zoom-through',
  PAN_LEFT: 'Pan lateral esquerdo',
  PAN_RIGHT: 'Pan lateral direito',
  STATIC: 'Estático',
};

export const LANGUAGE_LABEL: Record<string, string> = {
  'pt-BR': 'Português (BR)',
  'en-US': 'English (US)',
  es: 'Español',
};

export const NICHES = [
  'Curiosidades',
  'Mistérios',
  'História',
  'Finanças',
  'Estoicismo',
  'Documentário',
] as const;

export const VISUAL_STYLES = [
  'Documentário Sombrio',
  'Cinematográfico',
  'Ilustração Dark',
  'Editorial',
] as const;

export const DURATION_OPTIONS = [30, 45, 60] as const;

export const CAPTION_PRESET_LABEL = {
  'impact-dark': 'Impacto Dark',
  'minimal-clean': 'Minimal Clean',
  'highlight-neon': 'Highlight Neon',
} as const;

export function formatDurationMs(durationMs: number): string {
  const totalSeconds = Math.max(0, durationMs) / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds - minutes * 60;
  return `${String(minutes).padStart(2, '0')}:${seconds.toFixed(1).padStart(4, '0')}`;
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}
