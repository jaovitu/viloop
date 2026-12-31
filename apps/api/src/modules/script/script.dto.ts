import type { MotionEffect, WordTimestamp } from '@viloop/shared';

export interface UpdateSceneDto {
  label?: string;
  order?: number;
  narrationText?: string;
  visualPrompt?: string;
  motionEffect?: MotionEffect;
  timestamps?: WordTimestamp[];
}

export interface RewriteSceneDto {
  instruction: string;
}
