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
import { toRenderJobDto, toSceneDto } from '../projects/project.mapper';
import { ProjectsService } from '../projects/projects.service';
import {
  IMAGE_GENERATOR,
  type IImageGenerator,
} from './image-generator.port';
import type { GenerateScenesDto } from './scenes.dto';

const ALLOWED_MEDIA_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

@Injectable()
export class ScenesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
    @Inject(IMAGE_GENERATOR) private readonly imageGenerator: IImageGenerator,
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    @Inject(JOB_QUEUE) private readonly jobQueue: IJobQueue,
  ) {}

  async enqueueGenerate(
    userId: string,
    projectId: string,
    dto: GenerateScenesDto,
  ) {
    await this.projectsService.requireOwnedProject(userId, projectId);
    const scenes = await this.projectsService.listScenes(projectId);

    if (scenes.length === 0) {
      throw new BadRequestException(
        'Gere o roteiro antes de gerar as cenas visuais',
      );
    }

    const job = await this.prisma.renderJob.create({
      data: {
        projectId,
        type: 'GENERATE_SCENES',
        status: 'QUEUED',
        progress: 0,
      },
    });

    await this.prisma.project.update({
      where: { id: projectId },
      data: { status: 'GENERATING' },
    });

    await this.jobQueue.enqueueScenes({
      renderJobId: job.id,
      projectId,
      userId,
      sceneIds: dto.sceneIds,
    });

    return toRenderJobDto(job);
  }

  async processGenerate(payload: {
    renderJobId: string;
    projectId: string;
    userId: string;
    sceneIds?: string[];
  }): Promise<void> {
    const jobId = payload.renderJobId;

    try {
      await this.markJob(jobId, { status: 'PROCESSING', progress: 1 });

      const project = await this.projectsService.requireOwnedProject(
        payload.userId,
        payload.projectId,
      );
      const scenes = (await this.projectsService.listScenes(payload.projectId)).filter(
        (scene) =>
          !payload.sceneIds?.length || payload.sceneIds.includes(scene.id),
      );

      if (scenes.length === 0) {
        throw new Error('Nenhuma cena encontrada para gerar mídia');
      }

      for (let index = 0; index < scenes.length; index += 1) {
        const scene = scenes[index];
        const generated = await this.imageGenerator.generate({
          prompt: scene.visualPrompt,
          style: project.visualStyle,
          aspectRatio: '9:16',
        });

        const extension = generated.mimeType.includes('png')
          ? 'png'
          : generated.mimeType.includes('webp')
            ? 'webp'
            : 'jpg';
        const key = `projects/${project.id}/scenes/${scene.id}/media.${extension}`;

        await this.storage.upload({
          key,
          body: generated.imageBuffer,
          contentType: generated.mimeType,
        });

        await this.prisma.scene.update({
          where: { id: scene.id },
          data: {
            mediaKey: key,
            mediaType: 'image',
          },
        });

        const progress = Math.round(((index + 1) / scenes.length) * 100);
        await this.markJob(jobId, { progress });
      }

      await this.markJob(jobId, { status: 'COMPLETED', progress: 100 });
      await this.refreshProjectStatus(payload.projectId);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.markJob(jobId, { status: 'FAILED', error: message });
      await this.prisma.project.update({
        where: { id: payload.projectId },
        data: { status: 'FAILED' },
      });
      throw error;
    }
  }

  async uploadMedia(
    userId: string,
    projectId: string,
    sceneId: string,
    file?: { buffer: Buffer; mimetype: string; originalname: string },
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Envie um arquivo de mídia no campo file');
    }

    if (!ALLOWED_MEDIA_TYPES.has(file.mimetype)) {
      throw new BadRequestException('Tipo de mídia não suportado');
    }

    await this.projectsService.requireOwnedScene(userId, projectId, sceneId);

    const mediaType = file.mimetype.startsWith('video/') ? 'video' : 'image';
    const extension = this.extensionFromMime(file.mimetype, file.originalname);
    const key = `projects/${projectId}/scenes/${sceneId}/media.${extension}`;

    await this.storage.upload({
      key,
      body: file.buffer,
      contentType: file.mimetype,
    });

    const scene = await this.prisma.scene.update({
      where: { id: sceneId },
      data: { mediaKey: key, mediaType },
    });

    await this.refreshProjectStatus(projectId);

    return toSceneDto(scene, {
      audioUrl: await this.projectsService.signKey(scene.audioKey),
      mediaUrl: await this.projectsService.signKey(scene.mediaKey),
    });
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

  private extensionFromMime(mimeType: string, originalName: string): string {
    const fromName = originalName.split('.').pop()?.toLowerCase();
    if (fromName && fromName.length <= 5) {
      return fromName;
    }

    if (mimeType === 'image/png') return 'png';
    if (mimeType === 'image/webp') return 'webp';
    if (mimeType === 'image/gif') return 'gif';
    if (mimeType === 'video/webm') return 'webm';
    if (mimeType === 'video/quicktime') return 'mov';
    if (mimeType.startsWith('video/')) return 'mp4';
    return 'jpg';
  }
}
