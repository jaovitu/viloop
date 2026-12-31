import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RenderService } from './render.service';

vi.mock('node:fs/promises', () => ({
  mkdtemp: vi.fn(async () => '/tmp/viloop-render-test'),
  readFile: vi.fn(async () => Buffer.from('mp4')),
  rm: vi.fn(async () => undefined),
}));

describe('RenderService', () => {
  const prisma = {
    project: { update: vi.fn() },
    renderJob: { create: vi.fn(), update: vi.fn(), findFirst: vi.fn() },
  };
  const projectsService = {
    requireOwnedProject: vi.fn(),
    listScenes: vi.fn(),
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
  const videoRenderer = {
    render: vi.fn(),
  };

  let service: RenderService;

  beforeEach(() => {
    vi.clearAllMocks();
    storage.getSignedUrl.mockImplementation(async (key: string) => `https://signed/${key}`);
    service = new RenderService(
      prisma as never,
      projectsService as never,
      storage as never,
      jobQueue as never,
      videoRenderer as never,
    );
  });

  it('enqueues RENDER_VIDEO when every scene has audio and media', async () => {
    projectsService.requireOwnedProject.mockResolvedValue({ id: 'proj-1' });
    projectsService.listScenes.mockResolvedValue([
      { id: 'scene-1', audioKey: 'a.wav', mediaKey: 'm.png' },
    ]);
    prisma.renderJob.create.mockResolvedValue({
      id: 'job-3',
      projectId: 'proj-1',
      type: 'RENDER_VIDEO',
      status: 'QUEUED',
      progress: 0,
      error: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const job = await service.enqueueRender('user-1', 'proj-1');

    expect(jobQueue.enqueueRender).toHaveBeenCalledWith(
      expect.objectContaining({ renderJobId: 'job-3' }),
    );
    expect(job.type).toBe('RENDER_VIDEO');
  });

  it('refuses to render when a scene is missing assets', async () => {
    projectsService.requireOwnedProject.mockResolvedValue({ id: 'proj-1' });
    projectsService.listScenes.mockResolvedValue([
      { id: 'scene-1', audioKey: null, mediaKey: 'm.png' },
    ]);

    await expect(service.enqueueRender('user-1', 'proj-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('returns job progress for the owner', async () => {
    projectsService.requireOwnedProject.mockResolvedValue({ id: 'proj-1' });
    prisma.renderJob.findFirst.mockResolvedValue({
      id: 'job-3',
      projectId: 'proj-1',
      type: 'RENDER_VIDEO',
      status: 'PROCESSING',
      progress: 42,
      error: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const job = await service.getJob('user-1', 'proj-1', 'job-3');
    expect(job.progress).toBe(42);
  });

  it('returns a signed download URL for the final MP4', async () => {
    projectsService.requireOwnedProject.mockResolvedValue({
      id: 'proj-1',
      outputVideoKey: 'projects/proj-1/output/job-3.mp4',
    });

    const result = await service.getDownloadUrl('user-1', 'proj-1');
    expect(result.url).toBe('https://signed/projects/proj-1/output/job-3.mp4');
  });

  it('throws when the final video is not ready', async () => {
    projectsService.requireOwnedProject.mockResolvedValue({
      id: 'proj-1',
      outputVideoKey: null,
    });

    await expect(service.getDownloadUrl('user-1', 'proj-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('renders the composition, uploads the MP4 and completes the job', async () => {
    projectsService.requireOwnedProject.mockResolvedValue({
      id: 'proj-1',
      captionConfig: null,
      musicTrackKey: null,
      musicVolume: 0.15,
    });
    projectsService.listScenes.mockResolvedValue([
      {
        id: 'scene-1',
        audioKey: 'a.wav',
        mediaKey: 'm.png',
        mediaType: 'image',
        durationMs: 1500,
        motionEffect: 'ZOOM_IN',
        timestamps: [{ word: 'Olá', startMs: 0, endMs: 400 }],
      },
    ]);
    videoRenderer.render.mockImplementation(async ({ onProgress }) => {
      await onProgress?.(1);
    });

    await service.processRender({
      renderJobId: 'job-3',
      projectId: 'proj-1',
      userId: 'user-1',
    });

    expect(videoRenderer.render).toHaveBeenCalledWith(
      expect.objectContaining({
        composition: expect.objectContaining({
          width: 1080,
          height: 1920,
        }),
      }),
    );
    expect(storage.upload).toHaveBeenCalledWith(
      expect.objectContaining({
        contentType: 'video/mp4',
      }),
    );
    expect(prisma.project.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'COMPLETED' }),
      }),
    );
  });
});
