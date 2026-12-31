import {
  DEFAULT_CAPTION_CONFIG,
  VIDEO_DEFAULTS,
  type ProjectDto,
  type SceneDto,
  type VideoCompositionProps,
  type WordTimestamp,
} from '@viloop/shared';

const FALLBACK_SCENE_MS = 4000;

export function estimateSceneDurationMs(scene: SceneDto): number {
  if (scene.durationMs && scene.durationMs > 0) {
    return scene.durationMs;
  }

  const words = scene.narrationText.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(FALLBACK_SCENE_MS, words * 380);
}

export function sceneStartMs(scenes: SceneDto[], sceneId: string): number {
  let start = 0;
  for (const scene of scenes) {
    if (scene.id === sceneId) {
      return start;
    }
    start += estimateSceneDurationMs(scene);
  }
  return 0;
}

export function buildWordTimestamps(
  text: string,
  durationMs: number,
): WordTimestamp[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }

  const slice = durationMs / words.length;
  return words.map((word, index) => ({
    word,
    startMs: Math.round(index * slice),
    endMs: Math.round((index + 1) * slice),
  }));
}

export function toCompositionProps(project: ProjectDto): VideoCompositionProps {
  const scenes = [...(project.scenes ?? [])].sort((a, b) => a.order - b.order);

  return {
    fps: VIDEO_DEFAULTS.fps,
    width: VIDEO_DEFAULTS.width,
    height: VIDEO_DEFAULTS.height,
    captionConfig: project.captionConfig ?? DEFAULT_CAPTION_CONFIG,
    musicVolume: project.musicVolume ?? VIDEO_DEFAULTS.defaultMusicVolume,
    scenes: scenes.map((scene) => ({
      id: scene.id,
      mediaUrl: scene.mediaUrl ?? '',
      mediaType: scene.mediaType,
      audioUrl: scene.audioUrl ?? '',
      durationMs: estimateSceneDurationMs(scene),
      motionEffect: scene.motionEffect,
      timestamps:
        scene.timestamps && scene.timestamps.length > 0
          ? scene.timestamps
          : buildWordTimestamps(scene.narrationText, estimateSceneDurationMs(scene)),
    })),
  };
}

export function compositionDurationMs(project: ProjectDto): number {
  return (project.scenes ?? []).reduce(
    (total, scene) => total + estimateSceneDurationMs(scene),
    0,
  );
}
