import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import type {
  IJobQueue,
  RenderVideoJobPayload,
  ScenesJobPayload,
  VoiceJobPayload,
} from '../../common/ports/job-queue.port';
import { QUEUE_NAMES } from './queue.constants';

@Injectable()
export class BullmqJobQueueAdapter implements IJobQueue {
  constructor(
    @InjectQueue(QUEUE_NAMES.VOICE) private readonly voiceQueue: Queue,
    @InjectQueue(QUEUE_NAMES.SCENES) private readonly scenesQueue: Queue,
    @InjectQueue(QUEUE_NAMES.RENDER) private readonly renderQueue: Queue,
  ) {}

  async enqueueVoice(payload: VoiceJobPayload): Promise<void> {
    await this.voiceQueue.add('generate-voice', payload, {
      jobId: payload.renderJobId,
      removeOnComplete: 100,
      removeOnFail: 100,
    });
  }

  async enqueueScenes(payload: ScenesJobPayload): Promise<void> {
    await this.scenesQueue.add('generate-scenes', payload, {
      jobId: payload.renderJobId,
      removeOnComplete: 100,
      removeOnFail: 100,
    });
  }

  async enqueueRender(payload: RenderVideoJobPayload): Promise<void> {
    await this.renderQueue.add('render-video', payload, {
      jobId: payload.renderJobId,
      removeOnComplete: 50,
      removeOnFail: 50,
    });
  }
}
