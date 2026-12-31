import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { JOB_QUEUE, type IJobQueue } from '../../common/ports/job-queue.port';
import {
  STORAGE_PROVIDER,
  type IStorageProvider,
} from '../../common/ports/storage-provider.port';
import {
  VIDEO_RENDERER,
  type IVideoRenderer,
} from '../../common/ports/video-renderer.port';
import { PrismaService } from '../../infra/database/prisma.service';
import { toRenderJobDto } from '../projects/project.mapper';
import { ProjectsService } from '../projects/projects.service';
import { buildVideoCompositionProps } from './composition.mapper';

@Injectable()
export class RenderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    @Inject(JOB_QUEUE) private readonly jobQueue: IJobQueue,
    @Inject(VIDEO_RENDERER) private readonly videoRenderer: IVideoRenderer,
  ) {}

  async enqueueRender(userId: string, projectId: string) {
    await this.projectsService.requireOwnedProject(userId, projectId);
    const scenes = await this.projectsService.listScenes(projectId);

    if (scenes.length === 0) {
      throw new BadRequestException('Gere o roteiro antes de exportar o vídeo');
    }

    const missingAssets = scenes.some(
      (scene) => !scene.audioKey || !scene.mediaKey,
    );
    if (missingAssets) {
      throw new BadRequestException(
        'Todas as cenas precisam de áudio e mídia antes da renderização',
      );
    }

    const job = await this.prisma.renderJob.create({
      data: {
        projectId,
        type: 'RENDER_VIDEO',
        status: 'QUEUED',
        progress: 0,
      },
    });

    await this.prisma.project.update({
      where: { id: projectId },
      data: { status: 'RENDERING' },
    });

    await this.jobQueue.enqueueRender({
      renderJobId: job.id,
      projectId,
      userId,
    });

    return toRenderJobDto(job);
  }

  async getJob(userId: string, projectId: string, jobId: string) {
    await this.projectsService.requireOwnedProject(userId, projectId);

    const job = await this.prisma.renderJob.findFirst({
      where: { id: jobId, projectId },
    });

    if (!job) {
      throw new NotFoundException('Job não encontrado');
    }

    return toRenderJobDto(job);
  }

  async getDownloadUrl(userId: string, projectId: string) {
    const project = await this.projectsService.requireOwnedProject(
      userId,
      projectId,
    );

    if (!project.outputVideoKey) {
      throw new NotFoundException('O vídeo final ainda não está disponível');
    }

    const url = await this.storage.getSignedUrl(project.outputVideoKey);
    return { url, key: project.outputVideoKey };
  }

  async processRender(payload: {
    renderJobId: string;
    projectId: string;
    userId: string;
  }): Promise<void> {
    const jobId = payload.renderJobId;
    const tempDir = await mkdtemp(join(tmpdir(), 'viloop-render-'));
    const outputPath = join(tempDir, 'output.mp4');

    try {
      await this.markJob(jobId, { status: 'PROCESSING', progress: 5 });

      const project = await this.projectsService.requireOwnedProject(
        payload.userId,
        payload.projectId,
      );
      const scenes = await this.projectsService.listScenes(payload.projectId);

      const renderableScenes = [];
      for (const scene of scenes) {
        if (!scene.audioKey || !scene.mediaKey) {
          throw new Error(`A cena ${scene.id} está sem áudio ou mídia`);
        }

        renderableScenes.push({
          id: scene.id,
          mediaUrl: await this.storage.getSignedUrl(scene.mediaKey),
          mediaType: scene.mediaType,
          audioUrl: await this.storage.getSignedUrl(scene.audioKey),
          durationMs: scene.durationMs,
          motionEffect: scene.motionEffect,
          timestamps: scene.timestamps,
        });
      }

      const musicUrl = project.musicTrackKey
        ? await this.storage.getSignedUrl(project.musicTrackKey)
        : undefined;

      const composition = buildVideoCompositionProps({
        captionConfig: project.captionConfig,
        musicUrl,
        musicVolume: project.musicVolume,
        scenes: renderableScenes,
      });

      await this.markJob(jobId, { progress: 15 });

      await this.videoRenderer.render({
        composition,
        outputPath,
        onProgress: async (progress) => {
          const mapped = 15 + Math.round(progress * 75);
          await this.markJob(jobId, { progress: Math.min(mapped, 90) });
        },
      });

      await this.markJob(jobId, { progress: 92 });

      const videoBuffer = await readFile(outputPath);
      const outputKey = `projects/${project.id}/output/${jobId}.mp4`;
      await this.storage.upload({
        key: outputKey,
        body: videoBuffer,
        contentType: 'video/mp4',
      });

      await this.prisma.project.update({
        where: { id: project.id },
        data: {
          outputVideoKey: outputKey,
          status: 'COMPLETED',
        },
      });

      await this.markJob(jobId, { status: 'COMPLETED', progress: 100 });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.markJob(jobId, { status: 'FAILED', error: message });
      await this.prisma.project.update({
        where: { id: payload.projectId },
        data: { status: 'FAILED' },
      });
      throw error;
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  }

  private async markJob(
    jobId: string,
    data: {
      status?: 'PROCESSING' | 'COMPLETED' | 'FAILED';
      progress?: number;
      error?: string;
    },
  ) {
    await this.prisma.renderJob.update({
      where: { id: jobId },
      data,
    });
  }
}
