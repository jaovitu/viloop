import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import type { RenderVideoJobPayload } from '../../common/ports/job-queue.port';
import { RenderService } from '../../modules/render/render.service';
import { QUEUE_NAMES } from './queue.constants';

@Processor(QUEUE_NAMES.RENDER)
export class RenderWorker extends WorkerHost {
  private readonly logger = new Logger(RenderWorker.name);

  constructor(private readonly renderService: RenderService) {
    super();
  }

  async process(job: Job<RenderVideoJobPayload>): Promise<void> {
    this.logger.log(`Processando RENDER_VIDEO ${job.data.renderJobId}`);
    await this.renderService.processRender(job.data);
  }
}
