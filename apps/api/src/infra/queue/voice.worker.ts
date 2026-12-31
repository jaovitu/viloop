import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import type { VoiceJobPayload } from '../../common/ports/job-queue.port';
import { VoiceService } from '../../modules/voice/voice.service';
import { QUEUE_NAMES } from './queue.constants';

@Processor(QUEUE_NAMES.VOICE)
export class VoiceWorker extends WorkerHost {
  private readonly logger = new Logger(VoiceWorker.name);

  constructor(private readonly voiceService: VoiceService) {
    super();
  }

  async process(job: Job<VoiceJobPayload>): Promise<void> {
    this.logger.log(`Processando GENERATE_VOICE ${job.data.renderJobId}`);
    await this.voiceService.processGenerate(job.data);
  }
}
