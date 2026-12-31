import type {
  ProjectDto,
  RenderJobDto,
  SceneDto,
  UserDto,
  VoiceOption,
} from '@viloop/shared';
import { apiRequest, probeApi } from './http';
import { mockApi, ensureDemoAccount } from './mock';
import {
  getPersistedApiMode,
  persistApiMode,
  persistSession,
} from './session';
import {
  ApiError,
  type ApiMode,
  type AuthCredentials,
  type AuthSession,
  type CreateProjectInput,
  type CreateSceneInput,
  type DownloadResponse,
  type GenerateScenesInput,
  type GenerateVoiceInput,
  type JobEnqueueResponse,
  type ReorderScenesInput,
  type RewriteSceneInput,
  type UpdateProjectInput,
  type UpdateSceneInput,
} from './types';

let resolvedMode: ApiMode | null = null;
let resolving: Promise<ApiMode> | null = null;

function unwrapProject(payload: unknown): ProjectDto {
  if (payload && typeof payload === 'object' && 'project' in payload) {
    return (payload as { project: ProjectDto }).project;
  }
  return payload as ProjectDto;
}

function unwrapProjects(payload: unknown): ProjectDto[] {
  if (Array.isArray(payload)) {
    return payload as ProjectDto[];
  }
  if (payload && typeof payload === 'object' && 'projects' in payload) {
    return (payload as { projects: ProjectDto[] }).projects;
  }
  return [];
}

function unwrapScene(payload: unknown): SceneDto {
  if (payload && typeof payload === 'object' && 'scene' in payload) {
    return (payload as { scene: SceneDto }).scene;
  }
  return payload as SceneDto;
}

function unwrapVoices(payload: unknown): VoiceOption[] {
  if (Array.isArray(payload)) {
    return payload as VoiceOption[];
  }
  if (payload && typeof payload === 'object' && 'voices' in payload) {
    return (payload as { voices: VoiceOption[] }).voices;
  }
  return [];
}

function unwrapJob(payload: unknown, projectId: string): RenderJobDto {
  if (payload && typeof payload === 'object' && 'job' in payload) {
    return (payload as { job: RenderJobDto }).job;
  }
  if (payload && typeof payload === 'object' && 'id' in payload) {
    return payload as RenderJobDto;
  }
  if (payload && typeof payload === 'object' && 'jobId' in payload) {
    const jobId = String((payload as { jobId: string }).jobId);
    return {
      id: jobId,
      projectId,
      type: 'RENDER_VIDEO',
      status: 'QUEUED',
      progress: 0,
      error: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }
  throw new ApiError('A API não retornou um job válido.', 500, 'INVALID_JOB');
}

function unwrapDownload(payload: unknown, project: ProjectDto): DownloadResponse {
  if (typeof payload === 'string') {
    return { url: payload, filename: `${project.title}.mp4` };
  }
  if (payload && typeof payload === 'object') {
    const record = payload as { url?: string; signedUrl?: string; filename?: string };
    const url = record.url ?? record.signedUrl;
    if (url) {
      return {
        url,
        filename: record.filename ?? `${project.title}.mp4`,
      };
    }
  }
  throw new ApiError('A API não retornou a URL de download.', 500, 'INVALID_DOWNLOAD');
}

export async function resolveApiMode(): Promise<ApiMode> {
  if (resolvedMode) {
    return resolvedMode;
  }

  const persisted = getPersistedApiMode();
  if (persisted) {
    resolvedMode = persisted;
    if (persisted === 'fallback') {
      ensureDemoAccount();
    }
    return persisted;
  }

  if (!resolving) {
    resolving = probeApi().then((live) => {
      resolvedMode = live ? 'live' : 'fallback';
      persistApiMode(resolvedMode);
      if (resolvedMode === 'fallback') {
        ensureDemoAccount();
      }
      return resolvedMode;
    });
  }

  return resolving;
}

export function getApiMode(): ApiMode | null {
  return resolvedMode;
}

async function withMode<T>(live: () => Promise<T>, fallback: () => Promise<T>): Promise<T> {
  const mode = await resolveApiMode();
  return mode === 'live' ? live() : fallback();
}

export const api = {
  resolveApiMode,
  getApiMode,

  async login(input: AuthCredentials): Promise<AuthSession> {
    const session = await withMode(
      () => apiRequest<AuthSession>('/auth/login', { method: 'POST', body: input, auth: false }),
      () => mockApi.login(input),
    );
    persistSession(session);
    return session;
  },

  async register(input: AuthCredentials): Promise<AuthSession> {
    const session = await withMode(
      () =>
        apiRequest<AuthSession>('/auth/register', {
          method: 'POST',
          body: input,
          auth: false,
        }),
      () => mockApi.register(input),
    );
    persistSession(session);
    return session;
  },

  me(): Promise<UserDto> {
    return withMode(
      () => apiRequest<UserDto>('/auth/me'),
      () => mockApi.me(),
    );
  },

  listProjects(): Promise<ProjectDto[]> {
    return withMode(
      async () => unwrapProjects(await apiRequest<unknown>('/projects')),
      () => mockApi.listProjects(),
    );
  },

  createProject(input: CreateProjectInput): Promise<ProjectDto> {
    return withMode(
      async () =>
        unwrapProject(
          await apiRequest<unknown>('/projects', { method: 'POST', body: input }),
        ),
      () => mockApi.createProject(input),
    );
  },

  getProject(projectId: string): Promise<ProjectDto> {
    return withMode(
      async () => unwrapProject(await apiRequest<unknown>(`/projects/${projectId}`)),
      () => mockApi.getProject(projectId),
    );
  },

  updateProject(projectId: string, input: UpdateProjectInput): Promise<ProjectDto> {
    return withMode(
      async () =>
        unwrapProject(
          await apiRequest<unknown>(`/projects/${projectId}`, {
            method: 'PATCH',
            body: input,
          }),
        ),
      () => mockApi.updateProject(projectId, input),
    );
  },

  deleteProject(projectId: string): Promise<void> {
    return withMode(
      () => apiRequest<void>(`/projects/${projectId}`, { method: 'DELETE' }),
      () => mockApi.deleteProject(projectId),
    );
  },

  duplicateProject(projectId: string): Promise<ProjectDto> {
    return withMode(
      async () =>
        unwrapProject(
          await apiRequest<unknown>(`/projects/${projectId}/duplicate`, {
            method: 'POST',
          }),
        ),
      () => mockApi.duplicateProject(projectId),
    );
  },

  generateScript(projectId: string): Promise<ProjectDto> {
    return withMode(
      async () =>
        unwrapProject(
          await apiRequest<unknown>(`/projects/${projectId}/script/generate`, {
            method: 'POST',
          }),
        ),
      () => mockApi.generateScript(projectId),
    );
  },

  updateScene(
    projectId: string,
    sceneId: string,
    input: UpdateSceneInput,
  ): Promise<SceneDto> {
    return withMode(
      async () =>
        unwrapScene(
          await apiRequest<unknown>(`/projects/${projectId}/scenes/${sceneId}`, {
            method: 'PATCH',
            body: input,
          }),
        ),
      () => mockApi.updateScene(projectId, sceneId, input),
    );
  },

  rewriteScene(
    projectId: string,
    sceneId: string,
    input: RewriteSceneInput,
  ): Promise<SceneDto> {
    return withMode(
      async () =>
        unwrapScene(
          await apiRequest<unknown>(
            `/projects/${projectId}/scenes/${sceneId}/rewrite`,
            { method: 'POST', body: input },
          ),
        ),
      () => mockApi.rewriteScene(projectId, sceneId, input),
    );
  },

  createScene(projectId: string, input?: CreateSceneInput): Promise<ProjectDto> {
    return withMode(
      async () =>
        unwrapProject(
          await apiRequest<unknown>(`/projects/${projectId}/scenes`, {
            method: 'POST',
            body: input ?? {},
          }),
        ),
      () => mockApi.createScene(projectId, input),
    );
  },

  deleteScene(projectId: string, sceneId: string): Promise<ProjectDto> {
    return withMode(
      async () => {
        await apiRequest<unknown>(`/projects/${projectId}/scenes/${sceneId}`, {
          method: 'DELETE',
        });
        return unwrapProject(await apiRequest<unknown>(`/projects/${projectId}`));
      },
      () => mockApi.deleteScene(projectId, sceneId),
    );
  },

  reorderScenes(projectId: string, input: ReorderScenesInput): Promise<ProjectDto> {
    return withMode(
      async () =>
        unwrapProject(
          await apiRequest<unknown>(`/projects/${projectId}/scenes/reorder`, {
            method: 'POST',
            body: input,
          }),
        ),
      () => mockApi.reorderScenes(projectId, input),
    );
  },

  listVoices(language?: string): Promise<VoiceOption[]> {
    const query = language ? `?language=${encodeURIComponent(language)}` : '';
    return withMode(
      async () => unwrapVoices(await apiRequest<unknown>(`/voices${query}`)),
      () => mockApi.listVoices(language),
    );
  },

  generateVoice(
    projectId: string,
    input: GenerateVoiceInput = {},
  ): Promise<JobEnqueueResponse> {
    return withMode(
      async () => ({
        job: unwrapJob(
          await apiRequest<unknown>(`/projects/${projectId}/voice/generate`, {
            method: 'POST',
            body: input,
          }),
          projectId,
        ),
      }),
      () => mockApi.generateVoice(projectId, input),
    );
  },

  generateScenes(
    projectId: string,
    input: GenerateScenesInput = {},
  ): Promise<JobEnqueueResponse> {
    return withMode(
      async () => ({
        job: unwrapJob(
          await apiRequest<unknown>(`/projects/${projectId}/scenes/generate`, {
            method: 'POST',
            body: input,
          }),
          projectId,
        ),
      }),
      () => mockApi.generateScenes(projectId, input),
    );
  },

  uploadSceneMedia(
    projectId: string,
    sceneId: string,
    file: File,
  ): Promise<SceneDto> {
    const formData = new FormData();
    formData.append('file', file);
    return withMode(
      async () =>
        unwrapScene(
          await apiRequest<unknown>(
            `/projects/${projectId}/scenes/${sceneId}/media`,
            { method: 'POST', formData },
          ),
        ),
      () => mockApi.uploadSceneMedia(projectId, sceneId, file),
    );
  },

  renderProject(projectId: string): Promise<JobEnqueueResponse> {
    return withMode(
      async () => ({
        job: unwrapJob(
          await apiRequest<unknown>(`/projects/${projectId}/render`, {
            method: 'POST',
          }),
          projectId,
        ),
      }),
      () => mockApi.renderProject(projectId),
    );
  },

  getJob(projectId: string, jobId: string): Promise<RenderJobDto> {
    return withMode(
      async () => {
        const payload = await apiRequest<unknown>(
          `/projects/${projectId}/jobs/${jobId}`,
        );
        return unwrapJob(payload, projectId);
      },
      () => mockApi.getJob(projectId, jobId),
    );
  },

  async download(projectId: string): Promise<DownloadResponse> {
    return withMode(
      async () => {
        const project = unwrapProject(
          await apiRequest<unknown>(`/projects/${projectId}`),
        );
        return unwrapDownload(
          await apiRequest<unknown>(`/projects/${projectId}/download`),
          project,
        );
      },
      () => mockApi.download(projectId),
    );
  },
};
