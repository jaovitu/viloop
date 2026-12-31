import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  STORAGE_PROVIDER,
  type IStorageProvider,
} from '../../common/ports/storage-provider.port';
import { PrismaService } from '../../infra/database/prisma.service';
import {
  SCRIPT_GENERATOR,
  type IScriptGenerator,
} from '../script/script-generator.port';
import type { CreateProjectDto, UpdateProjectDto } from './projects.dto';
import {
  toProjectDto,
  toRenderJobDto,
  toSceneDto,
  type ProjectRecord,
  type SceneRecord,
} from './project.mapper';

const PROJECT_INCLUDE = {
  scenes: { orderBy: { order: 'asc' as const } },
  jobs: { orderBy: { createdAt: 'desc' as const } },
};

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    @Inject(SCRIPT_GENERATOR) private readonly scriptGenerator: IScriptGenerator,
  ) {}

  async create(userId: string, dto: CreateProjectDto) {
    this.assertCreateDto(dto);

    const project = await this.prisma.project.create({
      data: {
        userId,
        title: dto.title?.trim() || dto.topic.trim(),
        topic: dto.topic.trim(),
        niche: dto.niche.trim(),
        language: dto.language?.trim() || 'pt-BR',
        visualStyle: dto.visualStyle.trim(),
        targetDurationSec: dto.targetDurationSec ?? 45,
      },
      include: PROJECT_INCLUDE,
    });

    if (dto.generateScript === false) {
      return this.toDetailedDto(project);
    }

    const generated = await this.scriptGenerator.generate({
      topic: project.topic,
      niche: project.niche,
      language: project.language,
      targetDurationSec: project.targetDurationSec,
      visualStyle: project.visualStyle,
    });

    await this.prisma.scene.createMany({
      data: generated.scenes.map((scene) => ({
        projectId: project.id,
        order: scene.order,
        label: scene.label,
        narrationText: scene.narrationText,
        visualPrompt: scene.visualPrompt,
      })),
    });

    if (generated.title) {
      await this.prisma.project.update({
        where: { id: project.id },
        data: { title: dto.title?.trim() || generated.title },
      });
    }

    return this.getById(userId, project.id);
  }

  async list(userId: string) {
    const projects = await this.prisma.project.findMany({
      where: { userId, deletedAt: null },
      include: {
        scenes: { orderBy: { order: 'asc' }, take: 1 },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return Promise.all(
      projects.map(async (project) => {
        const firstScene = project.scenes[0];
        const thumbnailUrl = firstScene?.mediaKey
          ? await this.storage.getSignedUrl(firstScene.mediaKey)
          : null;

        return toProjectDto(project, { thumbnailUrl });
      }),
    );
  }

  async getById(userId: string, projectId: string) {
    const project = await this.requireOwnedProject(userId, projectId, true);
    return this.toDetailedDto(project);
  }

  async update(userId: string, projectId: string, dto: UpdateProjectDto) {
    await this.requireOwnedProject(userId, projectId);

    const project = await this.prisma.project.update({
      where: { id: projectId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.topic !== undefined ? { topic: dto.topic.trim() } : {}),
        ...(dto.niche !== undefined ? { niche: dto.niche.trim() } : {}),
        ...(dto.language !== undefined ? { language: dto.language.trim() } : {}),
        ...(dto.visualStyle !== undefined
          ? { visualStyle: dto.visualStyle.trim() }
          : {}),
        ...(dto.targetDurationSec !== undefined
          ? { targetDurationSec: dto.targetDurationSec }
          : {}),
        ...(dto.voiceId !== undefined ? { voiceId: dto.voiceId } : {}),
        ...(dto.captionConfig !== undefined
          ? {
              captionConfig:
                dto.captionConfig === null
                  ? (null as unknown as object)
                  : (dto.captionConfig as object),
            }
          : {}),
        ...(dto.musicTrackKey !== undefined
          ? { musicTrackKey: dto.musicTrackKey }
          : {}),
        ...(dto.musicVolume !== undefined ? { musicVolume: dto.musicVolume } : {}),
      },
      include: PROJECT_INCLUDE,
    });

    return this.toDetailedDto(project);
  }

  async requireOwnedProject(
    userId: string,
    projectId: string,
    withRelations = false,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, userId, deletedAt: null },
      include: withRelations ? PROJECT_INCLUDE : undefined,
    });

    if (!project) {
      throw new NotFoundException('Projeto não encontrado');
    }

    return project;
  }

  async requireOwnedScene(userId: string, projectId: string, sceneId: string) {
    await this.requireOwnedProject(userId, projectId);

    const scene = await this.prisma.scene.findFirst({
      where: { id: sceneId, projectId },
    });

    if (!scene) {
      throw new NotFoundException('Cena não encontrada');
    }

    return scene;
  }

  async listScenes(projectId: string) {
    return this.prisma.scene.findMany({
      where: { projectId },
      orderBy: { order: 'asc' },
    });
  }

  async signKey(key: string | null | undefined): Promise<string | null> {
    if (!key) {
      return null;
    }

    return this.storage.getSignedUrl(key);
  }

  private async toDetailedDto(project: ProjectRecord) {
    const scenes = await Promise.all(
      (project.scenes ?? []).map(async (scene: SceneRecord) =>
        toSceneDto(scene, {
          audioUrl: await this.signKey(scene.audioKey),
          mediaUrl: await this.signKey(scene.mediaKey),
        }),
      ),
    );

    const jobs = (project.jobs ?? []).map(toRenderJobDto);
    const outputVideoUrl = await this.signKey(project.outputVideoKey);
    const thumbnailUrl = scenes[0]?.mediaUrl ?? null;

    return toProjectDto(project, {
      scenes,
      jobs,
      thumbnailUrl,
      outputVideoUrl,
    });
  }

  private assertCreateDto(dto: CreateProjectDto): void {
    if (!dto?.topic?.trim()) {
      throw new BadRequestException('O tema do projeto é obrigatório');
    }
    if (!dto?.niche?.trim()) {
      throw new BadRequestException('O nicho do projeto é obrigatório');
    }
    if (!dto?.visualStyle?.trim()) {
      throw new BadRequestException('O estilo visual é obrigatório');
    }
  }
}
