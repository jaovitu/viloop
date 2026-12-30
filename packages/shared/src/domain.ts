import type {
  JobStatus,
  JobType,
  MotionEffect,
  ProjectStatus,
  SceneMediaType,
} from './enums';
import type { CaptionConfig, WordTimestamp } from './video';

export interface GeneratedSceneBlock {
  order: number;
  label: string;
  narrationText: string;
  visualPrompt: string;
}

export interface VoiceOption {
  id: string;
  name: string;
  language: string;
  tone: string;
  previewUrl?: string;
}

export interface UserDto {
  id: string;
  email: string;
  name: string | null;
  credits: number;
  createdAt: string;
  updatedAt: string;
}

export interface SceneDto {
  id: string;
  projectId: string;
  order: number;
  label: string;
  narrationText: string;
  visualPrompt: string;
  audioKey: string | null;
  audioUrl?: string | null;
  durationMs: number | null;
  timestamps: WordTimestamp[] | null;
  mediaKey: string | null;
  mediaUrl?: string | null;
  mediaType: SceneMediaType;
  motionEffect: MotionEffect;
  createdAt: string;
  updatedAt: string;
}

export interface RenderJobDto {
  id: string;
  projectId: string | null;
  type: JobType;
  status: JobStatus;
  progress: number;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDto {
  id: string;
  userId: string;
  title: string;
  topic: string;
  niche: string;
  language: string;
  visualStyle: string;
  targetDurationSec: number;
  voiceId: string | null;
  captionConfig: CaptionConfig | null;
  musicTrackKey: string | null;
  musicVolume: number;
  status: ProjectStatus;
  outputVideoKey: string | null;
  scenes?: SceneDto[];
  jobs?: RenderJobDto[];
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
