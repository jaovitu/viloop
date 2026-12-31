import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectsService } from './projects.service';

const now = new Date('2026-12-30T12:00:00.000Z');

function projectRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'proj-1',
    userId: 'user-1',
    title: 'Ponto Nemo',
    topic: 'Por que navios evitam o Ponto Nemo?',
    niche: 'Mistérios',
    language: 'pt-BR',
    visualStyle: 'Documentário Sombrio',
    targetDurationSec: 45,
    voiceId: null,
    captionConfig: null,
    musicTrackKey: null,
    musicVolume: 0.15,
    status: 'DRAFT',
    outputVideoKey: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    scenes: [],
    jobs: [],
    ...overrides,
  };
}

describe('ProjectsService', () => {
  const prisma = {
    project: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    scene: {
      createMany: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
  };
  const storage = {
    upload: vi.fn(),
    getSignedUrl: vi.fn(),
    delete: vi.fn(),
  };
  const scriptGenerator = {
    generate: vi.fn(),
    rewriteBlock: vi.fn(),
  };

  let service: ProjectsService;

  beforeEach(() => {
    vi.clearAllMocks();
    storage.getSignedUrl.mockImplementation(async (key: string) => `https://signed/${key}`);
    service = new ProjectsService(
      prisma as never,
      storage as never,
      scriptGenerator as never,
    );
  });

  it('creates a project and generates the initial script blocks', async () => {
    prisma.project.create.mockResolvedValue(projectRecord());
    scriptGenerator.generate.mockResolvedValue({
      title: 'Ponto Nemo',
      scenes: [
        {
          order: 1,
          label: 'Gancho',
          narrationText: 'Você já ouviu falar do Ponto Nemo?',
          visualPrompt: 'Cena 9:16',
        },
      ],
    });
    prisma.scene.createMany.mockResolvedValue({ count: 1 });
    prisma.project.update.mockResolvedValue(projectRecord());
    prisma.project.findFirst.mockResolvedValue(
      projectRecord({
        scenes: [
          {
            id: 'scene-1',
            projectId: 'proj-1',
            order: 1,
            label: 'Gancho',
            narrationText: 'Você já ouviu falar do Ponto Nemo?',
            visualPrompt: 'Cena 9:16',
            audioKey: null,
            durationMs: null,
            timestamps: null,
            mediaKey: 'media.png',
            mediaType: 'image',
            motionEffect: 'ZOOM_IN',
            createdAt: now,
            updatedAt: now,
          },
        ],
      }),
    );

    const result = await service.create('user-1', {
      topic: 'Por que navios evitam o Ponto Nemo?',
      niche: 'Mistérios',
      visualStyle: 'Documentário Sombrio',
    });

    expect(scriptGenerator.generate).toHaveBeenCalled();
    expect(result.scenes).toHaveLength(1);
    expect(result.scenes?.[0]?.mediaUrl).toBe('https://signed/media.png');
  });

  it('lists only the authenticated user projects with a thumbnail URL', async () => {
    prisma.project.findMany.mockResolvedValue([
      projectRecord({
        scenes: [
          {
            id: 'scene-1',
            projectId: 'proj-1',
            order: 1,
            label: 'Gancho',
            narrationText: 'Texto',
            visualPrompt: 'Prompt',
            audioKey: null,
            durationMs: null,
            timestamps: null,
            mediaKey: 'thumb.png',
            mediaType: 'image',
            motionEffect: 'ZOOM_IN',
            createdAt: now,
            updatedAt: now,
          },
        ],
      }),
    ]);

    const result = await service.list('user-1');

    expect(prisma.project.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1', deletedAt: null },
      }),
    );
    expect(result[0]?.thumbnailUrl).toBe('https://signed/thumb.png');
  });

  it('throws when the project does not belong to the user', async () => {
    prisma.project.findFirst.mockResolvedValue(null);

    await expect(service.getById('user-1', 'missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
