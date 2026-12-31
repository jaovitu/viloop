import type { RenderJobDto } from '@viloop/shared';
import { api } from './client';
import { ApiError } from './types';

export interface PollJobOptions {
  intervalMs?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  onProgress?: (job: RenderJobDto) => void;
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    if (!signal) return;
    const abort = () => {
      clearTimeout(timer);
      reject(new ApiError('Polling cancelado.', 0, 'ABORTED'));
    };
    if (signal.aborted) {
      abort();
      return;
    }
    signal.addEventListener('abort', abort, { once: true });
  });
}

export async function pollJob(
  projectId: string,
  jobId: string,
  options: PollJobOptions = {},
): Promise<RenderJobDto> {
  const intervalMs = options.intervalMs ?? 700;
  const timeoutMs = options.timeoutMs ?? 120000;
  const startedAt = Date.now();

  while (true) {
    if (options.signal?.aborted) {
      throw new ApiError('Polling cancelado.', 0, 'ABORTED');
    }

    const job = await api.getJob(projectId, jobId);
    options.onProgress?.(job);

    if (job.status === 'COMPLETED') {
      return job;
    }

    if (job.status === 'FAILED') {
      throw new ApiError(job.error || 'O job falhou.', 500, 'JOB_FAILED');
    }

    if (Date.now() - startedAt > timeoutMs) {
      throw new ApiError('O job excedeu o tempo limite.', 504, 'JOB_TIMEOUT');
    }

    await wait(intervalMs, options.signal);
  }
}
