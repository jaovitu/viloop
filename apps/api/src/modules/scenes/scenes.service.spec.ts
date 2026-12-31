import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ScenesService } from './scenes.service';

describe('ScenesService', () => {
  const prisma = {
    project: { update: vi.fn() },
    scene: { update: vi.fn() },
    renderJob: { create: vi.fn(), update: vi.fn() },
  };
  const projectsService = {
    requireOwnedProject: vi.fn(),
    requireOwnedScene: vi.fn(),
    listScenes: vi.fn(),
    signKey: vi.fn(),
  };
  const imageGenerator = { generate: vi.fn() };
  const storage = {
    upload: vi.fn(),
    getSignedUrl: vi.fn(),
    delete: vi.fn(),
  };
  const jobQueue = {
    enqueueVoice: vi.fn(),
    enqueueScenes: vi.fn(),
    enqueueRender: vi.fn(),
  };

  let service: ScenesService;

  beforeEach(() => {
    vi.clearAllMocks();
    projectsService.signKey.mockResolvedValue('https://signed/media.png');
    service = new ScenesService(
      prisma as never,
      projectsService as never,
      imageGenerator as never,
      storage as never,
      jobQueue as never,
    );
  });

  it('enqueues GENERATE_SCENES for the project blocks', async () => {
    projectsService.requireOwnedProject.mockResolvedValue({ id: 'proj-1' });
    projectsService.listScenes.mockResolvedValue([{ id: 'scene-1' }]);
    prisma.renderJob.create.mockResolvedValue({
      id: 'job-2',
      projectId: 'proj-1',
      type: 'GENERATE_SCENES',
      status: 'QUEUED',
      progress: 0,
      error: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const job = await service.enqueueGenerate('user-1', 'proj-1', {
      sceneIds: ['scene-1'],
    });

    expect(jobQueue.enqueueScenes).toHaveBeenCalledWith(
      expect.objectContaining({ renderJobId: 'job-2', sceneIds: ['scene-1'] }),
    );
    expect(job.type).toBe('GENERATE_SCENES');
  });

  it('generates 9:16 images through IImageGenerator and uploads them', async () => {
    projectsService.requireOwnedProject.mockResolvedValue({
      id: 'proj-1',
      visualStyle: 'Documentário Sombrio',
    });
    projectsService.listScenes
      .mockResolvedValueOnce([
        { id: 'scene-1', visualPrompt: 'Oceano escuro', audioKey: null, mediaKey: null },
      ])
      .mockResolvedValueOnce([
        { id: 'scene-1', audioKey: null, mediaKey: 'media.png' },
      ]);
    imageGenerator.generate.mockResolvedValue({
      imageBuffer: Buffer.from('png'),
      mimeType: 'image/png',
    });

    await service.processGenerate({
      renderJobId: 'job-2',
      projectId: 'proj-1',
      userId: 'user-1',
    });

    expect(imageGenerator.generate).toHaveBeenCalledWith({
      prompt: 'Oceano escuro',
      style: 'Documentário Sombrio',
      aspectRatio: '9:16',
    });
    expect(storage.upload).toHaveBeenCalled();
  });

  it('uploads custom media through IStorageProvider', async () => {
    projectsService.requireOwnedScene.mockResolvedValue({ id: 'scene-1' });
    prisma.scene.update.mockResolvedValue({
      id: 'scene-1',
      projectId: 'proj-1',
      order: 1,
      label: 'Gancho',
      narrationText: 'Texto',
      visualPrompt: 'Prompt',
      audioKey: null,
      durationMs: null,
      timestamps: null,
      mediaKey: 'projects/proj-1/scenes/scene-1/media.png',
      mediaType: 'image',
      motionEffect: 'ZOOM_IN',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    projectsService.listScenes.mockResolvedValue([
      { audioKey: null, mediaKey: 'media.png' },
    ]);

    const result = await service.uploadMedia('user-1', 'proj-1', 'scene-1', {
      buffer: Buffer.from('png'),
      mimetype: 'image/png',
      originalname: 'cena.png',
    });

    expect(storage.upload).toHaveBeenCalled();
    expect(result.mediaUrl).toBe('https://signed/media.png');
  });

  it('rejects unsupported uploads', async () => {
    await expect(
      service.uploadMedia('user-1', 'proj-1', 'scene-1', {
        buffer: Buffer.from('txt'),
        mimetype: 'text/plain',
        originalname: 'notes.txt',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
