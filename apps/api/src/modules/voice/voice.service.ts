import {
  BadRequestException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { JOB_QUEUE, type IJobQueue } from '../../common/ports/job-queue.port';
import {
  STORAGE_PROVIDER,
  type IStorageProvider,
} from '../../common/ports/storage-provider.port';
import { PrismaService } from '../../infra/database/prisma.service';
import { toRenderJobDto } from '../projects/project.mapper';
import { ProjectsService } from '../projects/projects.service';
import type { GenerateVoiceDto } from './voice.dto';
import { TTS_PROVIDER, type ITtsProvider } from './tts-provider.port';

@Injectable()
export class VoiceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
    @Inject(TTS_PROVIDER) private readonly ttsProvider: ITtsProvider,
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    @Inject(JOB_QUEUE) private readonly jobQueue: IJobQueue,
  ) {}

  listVoices(language?: string) {
    return this.ttsProvider.listVoices(language);
  }

  async enqueueGenerate(
    userId: string,
    projectId: string,
    dto: GenerateVoiceDto,
  ) {
    const project = await this.projectsService.requireOwnedProject(
      userId,
      projectId,
    );
    const scenes = await this.projectsService.listScenes(projectId);

    if (scenes.length === 0) {
      throw new BadRequestException(
        'Gere o roteiro antes de sintetizar a narração',
      );
    }

    const voiceId = dto.voiceId?.trim() || project.voiceId;
    if (!voiceId) {
      throw new BadRequestException('Selecione uma voz antes de gerar o áudio');
    }

    if (dto.voiceId && dto.voiceId !== project.voiceId) {
      await this.prisma.project.update({
        where: { id: projectId },
        data: { voiceId: dto.voiceId },
      });
    }

    const job = await this.prisma.renderJob.create({
      data: {
        projectId,
        type: 'GENERATE_VOICE',
        status: 'QUEUED',
        progress: 0,
      },
    });

    await this.prisma.project.update({
      where: { id: projectId },
      data: { status: 'GENERATING' },
    });

    await this.jobQueue.enqueueVoice({
      renderJobId: job.id,
      projectId,
      userId,
      sceneIds: dto.sceneIds,
      voiceId,
      speed: dto.speed,
    });

    return toRenderJobDto(job);
  }

  async processGenerate(payload: {
    renderJobId: string;
    projectId: string;
    userId: string;
    sceneIds?: string[];
    voiceId?: string;
    speed?: number;
  }): Promise<void> {
    const jobId = payload.renderJobId;

    try {
      await this.markJob(jobId, { status: 'PROCESSING', progress: 1 });

      const project = await this.projectsService.requireOwnedProject(
        payload.userId,
        payload.projectId,
      );
      const voiceId = payload.voiceId || project.voiceId;
      if (!voiceId) {
        throw new Error('Nenhuma voz selecionada para o projeto');
      }

      const scenes = (await this.projectsService.listScenes(payload.projectId)).filter(
        (scene) =>
          !payload.sceneIds?.length || payload.sceneIds.includes(scene.id),
      );

      if (scenes.length === 0) {
        throw new Error('Nenhuma cena encontrada para gerar narração');
      }

      for (let index = 0; index < scenes.length; index += 1) {
        const scene = scenes[index];
        const output = await this.ttsProvider.synthesize({
          text: scene.narrationText,
          voiceId,
          language: project.language,
          speed: payload.speed,
        });

        const extension = output.mimeType.includes('wav') ? 'wav' : 'mp3';
        const key = `projects/${project.id}/scenes/${scene.id}/audio.${extension}`;
        await this.storage.upload({
          key,
          body: output.audioBuffer,
          contentType: output.mimeType,
        });

        await this.prisma.scene.update({
          where: { id: scene.id },
          data: {
            audioKey: key,
            durationMs: output.durationMs,
            timestamps: output.timestamps as object[],
          },
        });

        const progress = Math.round(((index + 1) / scenes.length) * 100);
        await this.markJob(jobId, { progress });
      }

      await this.markJob(jobId, { status: 'COMPLETED', progress: 100 });
      await this.refreshProjectStatus(payload.projectId);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.markJob(jobId, {
        status: 'FAILED',
        error: message,
      });
      await this.prisma.project.update({
        where: { id: payload.projectId },
        data: { status: 'FAILED' },
      });
      throw error;
    }
  }

  private async markJob(
    jobId: string,
    data: { status?: 'PROCESSING' | 'COMPLETED' | 'FAILED'; progress?: number; error?: string },
  ) {
    await this.prisma.renderJob.update({
      where: { id: jobId },
      data,
    });
  }

  private async refreshProjectStatus(projectId: string) {
    const scenes = await this.projectsService.listScenes(projectId);
    const ready =
      scenes.length > 0 &&
      scenes.every((scene) => Boolean(scene.audioKey && scene.mediaKey));

    await this.prisma.project.update({
      where: { id: projectId },
      data: { status: ready ? 'READY' : 'DRAFT' },
    });
  }
}
