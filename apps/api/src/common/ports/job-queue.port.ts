export const JOB_QUEUE = Symbol('JOB_QUEUE');

export interface VoiceJobPayload {
  renderJobId: string;
  projectId: string;
  userId: string;
  sceneIds?: string[];
  voiceId?: string;
  speed?: number;
}

export interface ScenesJobPayload {
  renderJobId: string;
  projectId: string;
  userId: string;
  sceneIds?: string[];
}

export interface RenderVideoJobPayload {
  renderJobId: string;
  projectId: string;
  userId: string;
}

export interface IJobQueue {
  enqueueVoice(payload: VoiceJobPayload): Promise<void>;
  enqueueScenes(payload: ScenesJobPayload): Promise<void>;
  enqueueRender(payload: RenderVideoJobPayload): Promise<void>;
}
