import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ScriptService } from './script.service';

const now = new Date('2026-12-30T12:00:00.000Z');

describe('ScriptService', () => {
  const prisma = {
    project: { update: vi.fn() },
    scene: { deleteMany: vi.fn(), createMany: vi.fn(), update: vi.fn() },
    $transaction: vi.fn(),
  };
  const projectsService = {
    requireOwnedProject: vi.fn(),
    requireOwnedScene: vi.fn(),
    listScenes: vi.fn(),
    getById: vi.fn(),
    signKey: vi.fn(),
  };
  const scriptGenerator = {
    generate: vi.fn(),
    rewriteBlock: vi.fn(),
  };

  let service: ScriptService;

  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (tx: typeof prisma) => unknown) =>
      callback(prisma),
    );
    projectsService.signKey.mockResolvedValue(null);
    service = new ScriptService(
      prisma as never,
      projectsService as never,
      scriptGenerator as never,
    );
  });

  it('regenerates narrative blocks through IScriptGenerator', async () => {
    projectsService.requireOwnedProject.mockResolvedValue({
      id: 'proj-1',
      title: 'Ponto Nemo',
      topic: 'Ponto Nemo',
      niche: 'Mistérios',
      language: 'pt-BR',
      targetDurationSec: 45,
      visualStyle: 'Documentário Sombrio',
    });
    scriptGenerator.generate.mockResolvedValue({
      title: 'Ponto Nemo',
      scenes: [
        {
          order: 1,
          label: 'Gancho',
          narrationText: 'Gancho',
          visualPrompt: 'Prompt',
        },
      ],
    });
    projectsService.getById.mockResolvedValue({ id: 'proj-1', scenes: [] });

    await service.generate('user-1', 'proj-1');

    expect(scriptGenerator.generate).toHaveBeenCalled();
    expect(prisma.scene.deleteMany).toHaveBeenCalledWith({
      where: { projectId: 'proj-1' },
    });
    expect(prisma.scene.createMany).toHaveBeenCalled();
  });

  it('rewrites a single block with the generator port', async () => {
    projectsService.requireOwnedProject.mockResolvedValue({
      id: 'proj-1',
      topic: 'Ponto Nemo',
      language: 'pt-BR',
    });
    projectsService.requireOwnedScene.mockResolvedValue({
      id: 'scene-1',
      narrationText: 'Texto atual',
    });
    projectsService.listScenes.mockResolvedValue([
      { label: 'Gancho', narrationText: 'Texto atual' },
    ]);
    scriptGenerator.rewriteBlock.mockResolvedValue({
      narrationText: 'Texto reescrito',
      visualPrompt: 'Novo prompt',
    });
    prisma.scene.update.mockResolvedValue({
      id: 'scene-1',
      projectId: 'proj-1',
      order: 1,
      label: 'Gancho',
      narrationText: 'Texto reescrito',
      visualPrompt: 'Novo prompt',
      audioKey: null,
      durationMs: null,
      timestamps: null,
      mediaKey: null,
      mediaType: 'image',
      motionEffect: 'ZOOM_IN',
      createdAt: now,
      updatedAt: now,
    });

    const result = await service.rewriteScene('user-1', 'proj-1', 'scene-1', {
      instruction: 'Deixe mais curto',
    });

    expect(scriptGenerator.rewriteBlock).toHaveBeenCalled();
    expect(result.narrationText).toBe('Texto reescrito');
  });
});
