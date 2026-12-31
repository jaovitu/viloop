import {
  BadRequestException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { MOTION_EFFECTS } from '@viloop/shared';
import { PrismaService } from '../../infra/database/prisma.service';
import { ProjectsService } from '../projects/projects.service';
import { toSceneDto } from '../projects/project.mapper';
import type { RewriteSceneDto, UpdateSceneDto } from './script.dto';
import {
  SCRIPT_GENERATOR,
  type IScriptGenerator,
} from './script-generator.port';

@Injectable()
export class ScriptService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
    @Inject(SCRIPT_GENERATOR)
    private readonly scriptGenerator: IScriptGenerator,
  ) {}

  async generate(userId: string, projectId: string) {
    const project = await this.projectsService.requireOwnedProject(
      userId,
      projectId,
    );

    await this.prisma.project.update({
      where: { id: projectId },
      data: { status: 'GENERATING' },
    });

    try {
      const generated = await this.scriptGenerator.generate({
        topic: project.topic,
        niche: project.niche,
        language: project.language,
        targetDurationSec: project.targetDurationSec,
        visualStyle: project.visualStyle,
      });

      await this.prisma.$transaction(async (tx) => {
        await tx.scene.deleteMany({ where: { projectId } });
        await tx.scene.createMany({
          data: generated.scenes.map((scene) => ({
            projectId,
            order: scene.order,
            label: scene.label,
            narrationText: scene.narrationText,
            visualPrompt: scene.visualPrompt,
          })),
        });
        await tx.project.update({
          where: { id: projectId },
          data: {
            title: generated.title || project.title,
            status: 'DRAFT',
          },
        });
      });

      return this.projectsService.getById(userId, projectId);
    } catch (error) {
      await this.prisma.project.update({
        where: { id: projectId },
        data: { status: 'FAILED' },
      });
      throw error;
    }
  }

  async updateScene(
    userId: string,
    projectId: string,
    sceneId: string,
    dto: UpdateSceneDto,
  ) {
    await this.projectsService.requireOwnedScene(userId, projectId, sceneId);

    if (
      dto.motionEffect &&
      !MOTION_EFFECTS.includes(dto.motionEffect)
    ) {
      throw new BadRequestException('Efeito de movimento inválido');
    }

    const scene = await this.prisma.scene.update({
      where: { id: sceneId },
      data: {
        ...(dto.label !== undefined ? { label: dto.label } : {}),
        ...(dto.order !== undefined ? { order: dto.order } : {}),
        ...(dto.narrationText !== undefined
          ? { narrationText: dto.narrationText }
          : {}),
        ...(dto.visualPrompt !== undefined
          ? { visualPrompt: dto.visualPrompt }
          : {}),
        ...(dto.motionEffect !== undefined
          ? { motionEffect: dto.motionEffect }
          : {}),
        ...(dto.timestamps !== undefined
          ? { timestamps: dto.timestamps as object[] }
          : {}),
      },
    });

    return toSceneDto(scene, {
      audioUrl: await this.projectsService.signKey(scene.audioKey),
      mediaUrl: await this.projectsService.signKey(scene.mediaKey),
    });
  }

  async rewriteScene(
    userId: string,
    projectId: string,
    sceneId: string,
    dto: RewriteSceneDto,
  ) {
    if (!dto?.instruction?.trim()) {
      throw new BadRequestException('A instrução de reescrita é obrigatória');
    }

    const project = await this.projectsService.requireOwnedProject(
      userId,
      projectId,
    );
    const scene = await this.projectsService.requireOwnedScene(
      userId,
      projectId,
      sceneId,
    );
    const siblings = await this.projectsService.listScenes(projectId);
    const context = siblings
      .map((item) => `${item.label}: ${item.narrationText}`)
      .join('\n');

    const rewritten = await this.scriptGenerator.rewriteBlock({
      currentText: scene.narrationText,
      instruction: dto.instruction.trim(),
      context: `${project.topic}\n${context}`,
      language: project.language,
    });

    const updated = await this.prisma.scene.update({
      where: { id: sceneId },
      data: {
        narrationText: rewritten.narrationText,
        visualPrompt: rewritten.visualPrompt,
      },
    });

    return toSceneDto(updated, {
      audioUrl: await this.projectsService.signKey(updated.audioKey),
      mediaUrl: await this.projectsService.signKey(updated.mediaKey),
    });
  }
}
