export const PROJECT_STATUSES = [
  'DRAFT',
  'GENERATING',
  'READY',
  'RENDERING',
  'COMPLETED',
  'FAILED',
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const MOTION_EFFECTS = [
  'ZOOM_IN',
  'ZOOM_OUT',
  'ZOOM_THROUGH',
  'PAN_LEFT',
  'PAN_RIGHT',
  'STATIC',
] as const;

export type MotionEffect = (typeof MOTION_EFFECTS)[number];

export const JOB_TYPES = [
  'GENERATE_VOICE',
  'GENERATE_SCENES',
  'RENDER_VIDEO',
] as const;

export type JobType = (typeof JOB_TYPES)[number];

export const JOB_STATUSES = [
  'QUEUED',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

export const SCENE_MEDIA_TYPES = ['image', 'video'] as const;

export type SceneMediaType = (typeof SCENE_MEDIA_TYPES)[number];

export const CAPTION_PRESETS = [
  'impact-dark',
  'minimal-clean',
  'highlight-neon',
] as const;

export type CaptionPreset = (typeof CAPTION_PRESETS)[number];

export const SUPPORTED_LANGUAGES = ['pt-BR', 'en-US', 'es'] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];
