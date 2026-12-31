import type {
  CaptionConfig,
  JobStatus,
  JobType,
  MotionEffect,
  ProjectDto,
  ProjectStatus,
  RenderJobDto,
  SceneDto,
  SceneMediaType,
  WordTimestamp,
} from '@viloop/shared';

export interface SceneRecord {
  id: string;
  projectId: string;
  order: number;
  label: string;
  narrationText: string;
  visualPrompt: string;
  audioKey: string | null;
  durationMs: number | null;
  timestamps: unknown;
  mediaKey: string | null;
  mediaType: string;
  motionEffect: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RenderJobRecord {
  id: string;
  projectId: string | null;
  type: string;
  status: string;
  progress: number;
  error: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectRecord {
  id: string;
  userId: string;
  title: string;
  topic: string;
  niche: string;
  language: string;
  visualStyle: string;
  targetDurationSec: number;
  voiceId: string | null;
  captionConfig: unknown;
  musicTrackKey: string | null;
  musicVolume: number;
  status: string;
  outputVideoKey: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  scenes?: SceneRecord[];
  jobs?: RenderJobRecord[];
}

export function toIso(date: Date | null): string | null {
  return date ? date.toISOString() : null;
}

export function asWordTimestamps(value: unknown): WordTimestamp[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  return value.filter(isWordTimestamp);
}

function isWordTimestamp(value: unknown): value is WordTimestamp {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.word === 'string' &&
    typeof candidate.startMs === 'number' &&
    typeof candidate.endMs === 'number'
  );
}

export function asCaptionConfig(value: unknown): CaptionConfig | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.preset !== 'string' ||
    typeof candidate.highlightColor !== 'string' ||
    typeof candidate.fontSize !== 'number' ||
    typeof candidate.positionY !== 'number'
  ) {
    return null;
  }

  return {
    preset: candidate.preset as CaptionConfig['preset'],
    highlightColor: candidate.highlightColor,
    fontSize: candidate.fontSize,
    positionY: candidate.positionY,
  };
}

export function toSceneDto(
  scene: SceneRecord,
  urls?: { audioUrl?: string | null; mediaUrl?: string | null },
): SceneDto {
  return {
    id: scene.id,
    projectId: scene.projectId,
    order: scene.order,
    label: scene.label,
    narrationText: scene.narrationText,
    visualPrompt: scene.visualPrompt,
    audioKey: scene.audioKey,
    audioUrl: urls?.audioUrl ?? null,
    durationMs: scene.durationMs,
    timestamps: asWordTimestamps(scene.timestamps),
    mediaKey: scene.mediaKey,
    mediaUrl: urls?.mediaUrl ?? null,
    mediaType: (scene.mediaType === 'video' ? 'video' : 'image') as SceneMediaType,
    motionEffect: scene.motionEffect as MotionEffect,
    createdAt: scene.createdAt.toISOString(),
    updatedAt: scene.updatedAt.toISOString(),
  };
}

export function toRenderJobDto(job: RenderJobRecord): RenderJobDto {
  return {
    id: job.id,
    projectId: job.projectId,
    type: job.type as JobType,
    status: job.status as JobStatus,
    progress: job.progress,
    error: job.error,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  };
}

export function toProjectDto(
  project: ProjectRecord,
  extras?: {
    scenes?: SceneDto[];
    jobs?: RenderJobDto[];
    thumbnailUrl?: string | null;
    outputVideoUrl?: string | null;
  },
): ProjectDto & {
  thumbnailUrl?: string | null;
  outputVideoUrl?: string | null;
} {
  return {
    id: project.id,
    userId: project.userId,
    title: project.title,
    topic: project.topic,
    niche: project.niche,
    language: project.language,
    visualStyle: project.visualStyle,
    targetDurationSec: project.targetDurationSec,
    voiceId: project.voiceId,
    captionConfig: asCaptionConfig(project.captionConfig),
    musicTrackKey: project.musicTrackKey,
    musicVolume: project.musicVolume,
    status: project.status as ProjectStatus,
    outputVideoKey: project.outputVideoKey,
    scenes: extras?.scenes,
    jobs: extras?.jobs,
    deletedAt: toIso(project.deletedAt),
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
    thumbnailUrl: extras?.thumbnailUrl,
    outputVideoUrl: extras?.outputVideoUrl,
  };
}
