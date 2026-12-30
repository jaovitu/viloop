import type { CaptionPreset, MotionEffect, SceneMediaType } from './enums';

export interface WordTimestamp {
  word: string;
  startMs: number;
  endMs: number;
}

export interface CaptionConfig {
  preset: CaptionPreset;
  highlightColor: string;
  fontSize: number;
  positionY: number; // percentual da tela
}

export interface VideoCompositionScene {
  id: string;
  mediaUrl: string;
  mediaType: SceneMediaType;
  audioUrl: string;
  durationMs: number;
  motionEffect: MotionEffect;
  timestamps: WordTimestamp[];
}

export interface VideoCompositionProps {
  fps: 30 | 60;
  width: 1080;
  height: 1920;
  captionConfig: CaptionConfig;
  musicUrl?: string;
  musicVolume: number;
  scenes: VideoCompositionScene[];
}

export const VIDEO_DEFAULTS = {
  fps: 30 as const,
  width: 1080 as const,
  height: 1920 as const,
  defaultMusicVolume: 0.15,
};

export const DEFAULT_CAPTION_CONFIG: CaptionConfig = {
  preset: 'impact-dark',
  highlightColor: '#A855F7',
  fontSize: 64,
  positionY: 75,
};
