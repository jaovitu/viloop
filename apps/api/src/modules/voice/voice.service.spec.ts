import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VoiceService } from './voice.service';

describe('VoiceService', () => {
  const prisma = {
    project: { update: vi.fn() },
    scene: { update: vi.fn() },
    renderJob: { create: vi.fn(), update: vi.fn() },
  };
  const projectsService = {
    requireOwnedProject: vi.fn(),
    listScenes: vi.fn(),
  };
  const ttsProvider = {
    listVoices: vi.fn(),
    synthesize: vi.fn(),
  };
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

  let service: VoiceService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new VoiceService(
      prisma as never,
      projectsService as never,
      ttsProvider as never,
      storage as never,
      jobQueue as never,
    );
  });

  it('lists voices from ITtsProvider', async () => {
    ttsProvider.listVoices.mockResolvedValue([{ id: 'mock-pt-br-marina' }]);
    await expect(service.listVoices('pt-BR')).resolves.toEqual([
      { id: 'mock-pt-br-marina' },
    ]);
  });

  it('enqueues GENERATE_VOICE and persists a RenderJob', async () => {
    projectsService.requireOwnedProject.mockResolvedValue({
      id: 'proj-1',
      voiceId: 'mock-pt-br-marina',
    });
    projectsService.listScenes.mockResolvedValue([{ id: 'scene-1' }]);
    prisma.renderJob.create.mockResolvedValue({
      id: 'job-1',
      projectId: 'proj-1',
      type: 'GENERATE_VOICE',
      status: 'QUEUED',
      progress: 0,
      error: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const job = await service.enqueueGenerate('user-1', 'proj-1', {});

    expect(jobQueue.enqueueVoice).toHaveBeenCalledWith(
      expect.objectContaining({
        renderJobId: 'job-1',
        voiceId: 'mock-pt-br-marina',
      }),
    );
    expect(job.status).toBe('QUEUED');
  });

  it('requires a script before generating voice', async () => {
    projectsService.requireOwnedProject.mockResolvedValue({
      id: 'proj-1',
      voiceId: 'mock-pt-br-marina',
    });
    projectsService.listScenes.mockResolvedValue([]);

    await expect(
      service.enqueueGenerate('user-1', 'proj-1', {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('synthesizes audio, uploads it and stores timestamps', async () => {
    projectsService.requireOwnedProject.mockResolvedValue({
      id: 'proj-1',
      language: 'pt-BR',
      voiceId: 'mock-pt-br-marina',
    });
    projectsService.listScenes
      .mockResolvedValueOnce([
        { id: 'scene-1', narrationText: 'Olá mundo', audioKey: null, mediaKey: null },
      ])
      .mockResolvedValueOnce([
        { id: 'scene-1', audioKey: 'audio.wav', mediaKey: null },
      ]);
    ttsProvider.synthesize.mockResolvedValue({
      audioBuffer: Buffer.from('wav'),
      mimeType: 'audio/wav',
      durationMs: 1200,
      timestamps: [{ word: 'Olá', startMs: 0, endMs: 400 }],
    });

    await service.processGenerate({
      renderJobId: 'job-1',
      projectId: 'proj-1',
      userId: 'user-1',
    });

    expect(storage.upload).toHaveBeenCalled();
    expect(prisma.scene.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ durationMs: 1200 }),
      }),
    );
    expect(prisma.renderJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'COMPLETED', progress: 100 }),
      }),
    );
  });
});
