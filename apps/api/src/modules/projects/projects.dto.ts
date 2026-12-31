import type { CaptionConfig } from '@viloop/shared';

export interface CreateProjectDto {
  title?: string;
  topic: string;
  niche: string;
  language?: string;
  visualStyle: string;
  targetDurationSec?: number;
  generateScript?: boolean;
}

export interface UpdateProjectDto {
  title?: string;
  topic?: string;
  niche?: string;
  language?: string;
  visualStyle?: string;
  targetDurationSec?: number;
  voiceId?: string | null;
  captionConfig?: CaptionConfig | null;
  musicTrackKey?: string | null;
  musicVolume?: number;
}
