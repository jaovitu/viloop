import type {
  CaptionConfig,
  MotionEffect,
  ProjectDto,
  RenderJobDto,
  SceneDto,
  UserDto,
  VoiceOption,
  WordTimestamp,
} from '@viloop/shared';

export type ApiMode = 'live' | 'fallback';

export interface AuthCredentials {
  email: string;
  password: string;
  name?: string;
}

export interface AuthSession {
  token: string;
  user: UserDto;
}

export interface CreateProjectInput {
  topic: string;
  niche: string;
  language: string;
  targetDurationSec: number;
  visualStyle: string;
  title?: string;
}

export interface UpdateProjectInput {
  title?: string;
  voiceId?: string | null;
  captionConfig?: CaptionConfig | null;
  musicTrackKey?: string | null;
  musicVolume?: number;
}

export interface UpdateSceneInput {
  label?: string;
  narrationText?: string;
  visualPrompt?: string;
  motionEffect?: MotionEffect;
  timestamps?: WordTimestamp[];
}

export interface RewriteSceneInput {
  instruction: string;
}

export interface GenerateVoiceInput {
  sceneIds?: string[];
  voiceId?: string;
  speed?: number;
}

export interface GenerateScenesInput {
  sceneIds?: string[];
}

export interface CreateSceneInput {
  label?: string;
  narrationText?: string;
  visualPrompt?: string;
}

export interface ReorderScenesInput {
  sceneIds: string[];
}

export interface JobEnqueueResponse {
  job: RenderJobDto;
}

export interface DownloadResponse {
  url: string;
  filename: string;
}

export interface ListProjectsResponse {
  projects: ProjectDto[];
}

export interface ProjectResponse {
  project: ProjectDto;
}

export interface SceneResponse {
  scene: SceneDto;
}

export interface VoicesResponse {
  voices: VoiceOption[];
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 500, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}
