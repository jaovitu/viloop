import {
  DEFAULT_CAPTION_CONFIG,
  VIDEO_DEFAULTS,
  type CaptionConfig,
  type CaptionPreset,
  type MotionEffect,
  type SceneMediaType,
  type VideoCompositionProps,
  type VideoCompositionScene,
  type WordTimestamp,
} from '@viloop/shared';

export {
  DEFAULT_CAPTION_CONFIG,
  VIDEO_DEFAULTS,
  type CaptionConfig,
  type CaptionPreset,
  type MotionEffect,
  type SceneMediaType,
  type VideoCompositionProps,
  type VideoCompositionScene,
  type WordTimestamp,
};

export const SHORT_VIDEO_COMPOSITION_ID = 'ShortVideo';

export const DEFAULT_EMPTY_DURATION_MS = 5000;
export const FALLBACK_SCENE_DURATION_MS = 1000;

export const DEFAULT_VIDEO_COMPOSITION_PROPS: VideoCompositionProps = {
  fps: VIDEO_DEFAULTS.fps,
  width: VIDEO_DEFAULTS.width,
  height: VIDEO_DEFAULTS.height,
  captionConfig: DEFAULT_CAPTION_CONFIG,
  musicVolume: VIDEO_DEFAULTS.defaultMusicVolume,
  scenes: [],
};

export interface ComputedSceneTiming {
  scene: VideoCompositionScene;
  index: number;
  startMs: number;
  durationMs: number;
  endMs: number;
  startFrame: number;
  durationInFrames: number;
}

export function sanitizeDurationMs(
  durationMs: number,
  fallbackMs: number = FALLBACK_SCENE_DURATION_MS,
): number {
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    return fallbackMs;
  }
  return durationMs;
}

export function msToFrames(durationMs: number, fps: number): number {
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : VIDEO_DEFAULTS.fps;
  const safeMs = sanitizeDurationMs(durationMs);
  return Math.max(1, Math.round((safeMs / 1000) * safeFps));
}

/**
 * Computes sequential frame timings for each scene using cumulative millisecond
 * rounding so total video frames never drift from total audio duration across cuts.
 */
export function computeSceneTimings(
  scenes: VideoCompositionScene[],
  fps: number,
): ComputedSceneTiming[] {
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : VIDEO_DEFAULTS.fps;
  const timings: ComputedSceneTiming[] = [];

  let cumulativeMs = 0;
  let currentStartFrame = 0;

  for (let index = 0; index < scenes.length; index += 1) {
    const scene = scenes[index];
    const durationMs = sanitizeDurationMs(scene.durationMs);
    const startMs = cumulativeMs;
    const endMs = startMs + durationMs;

    const targetEndFrame = Math.round((endMs / 1000) * safeFps);
    const durationInFrames = Math.max(1, targetEndFrame - currentStartFrame);

    timings.push({
      scene,
      index,
      startMs,
      durationMs,
      endMs,
      startFrame: currentStartFrame,
      durationInFrames,
    });

    cumulativeMs = endMs;
    currentStartFrame += durationInFrames;
  }

  return timings;
}

export function calculateTotalDurationInFrames(
  scenes: VideoCompositionScene[],
  fps: number,
): number {
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : VIDEO_DEFAULTS.fps;

  if (!scenes || scenes.length === 0) {
    return msToFrames(DEFAULT_EMPTY_DURATION_MS, safeFps);
  }

  const timings = computeSceneTimings(scenes, safeFps);
  const lastTiming = timings[timings.length - 1];
  return Math.max(1, lastTiming.startFrame + lastTiming.durationInFrames);
}
