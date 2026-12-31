import {
  DEFAULT_CAPTION_CONFIG,
  VIDEO_DEFAULTS,
  type CaptionConfig,
  type MotionEffect,
  type SceneMediaType,
  type VideoCompositionProps,
  type WordTimestamp,
} from '@viloop/shared';
import { asCaptionConfig, asWordTimestamps } from '../projects/project.mapper';

export interface RenderableScene {
  id: string;
  mediaUrl: string;
  mediaType: string;
  audioUrl: string;
  durationMs: number | null;
  motionEffect: string;
  timestamps: unknown;
}

export function buildVideoCompositionProps(params: {
  captionConfig: unknown;
  musicUrl?: string;
  musicVolume: number;
  scenes: RenderableScene[];
}): VideoCompositionProps {
  const captionConfig: CaptionConfig =
    asCaptionConfig(params.captionConfig) ?? DEFAULT_CAPTION_CONFIG;

  return {
    fps: VIDEO_DEFAULTS.fps,
    width: VIDEO_DEFAULTS.width,
    height: VIDEO_DEFAULTS.height,
    captionConfig,
    musicUrl: params.musicUrl,
    musicVolume: params.musicVolume,
    scenes: params.scenes.map((scene) => ({
      id: scene.id,
      mediaUrl: scene.mediaUrl,
      mediaType: (scene.mediaType === 'video' ? 'video' : 'image') as SceneMediaType,
      audioUrl: scene.audioUrl,
      durationMs: scene.durationMs && scene.durationMs > 0 ? scene.durationMs : 1000,
      motionEffect: scene.motionEffect as MotionEffect,
      timestamps: (asWordTimestamps(scene.timestamps) ?? []) as WordTimestamp[],
    })),
  };
}
