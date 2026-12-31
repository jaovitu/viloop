import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import type { ScenesJobPayload } from '../../common/ports/job-queue.port';
import { ScenesService } from '../../modules/scenes/scenes.service';
import { QUEUE_NAMES } from './queue.constants';

@Processor(QUEUE_NAMES.SCENES)
export class ScenesWorker extends WorkerHost {
  private readonly logger = new Logger(ScenesWorker.name);

  constructor(private readonly scenesService: ScenesService) {
    super();
  }

  async process(job: Job<ScenesJobPayload>): Promise<void> {
    this.logger.log(`Processando GENERATE_SCENES ${job.data.renderJobId}`);
    await this.scenesService.processGenerate(job.data);
  }
}
