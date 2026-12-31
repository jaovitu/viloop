import {
  DEFAULT_CAPTION_CONFIG,
  type ProjectDto,
  type RenderJobDto,
  type SceneDto,
  type SceneMediaType,
  type UserDto,
} from '@viloop/shared';
import { buildWordTimestamps } from '../composition';
import { createPlaceholderMp4Blob, createSilentWavDataUri } from './audio';
import {
  createDemoUser,
  createEmptyDatabase,
  createId,
  createJob,
  generateScriptBlocks,
  mediaForIndex,
  MOCK_VOICES,
  type MockDatabase,
  type MockUserRecord,
} from './mock-data';
import { getStoredToken } from './session';
import {
  ApiError,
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

const STORAGE_KEY = 'viloop.mock.db';
const jobs = new Map<string, RenderJobDto>();
const downloadUrls = new Map<string, string>();

function nowIso(): string {
  return new Date().toISOString();
}

function readDb(): MockDatabase {
  if (typeof window === 'undefined') {
    return createEmptyDatabase();
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const db = createEmptyDatabase();
    writeDb(db);
    return db;
  }

  try {
    return JSON.parse(raw) as MockDatabase;
  } catch {
    const db = createEmptyDatabase();
    writeDb(db);
    return db;
  }
}

function writeDb(db: MockDatabase): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function publicUser(user: MockUserRecord): UserDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    credits: user.credits,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function requireUser(): MockUserRecord {
  const token = getStoredToken();
  if (!token?.startsWith('mock.')) {
    throw new ApiError('Sessão expirada. Entre novamente.', 401, 'UNAUTHENTICATED');
  }

  const userId = token.slice(5);
  const user = readDb().users.find((item) => item.id === userId);
  if (!user) {
    throw new ApiError('Sessão inválida.', 401, 'UNAUTHENTICATED');
  }
  return user;
}

function getOwnedProject(projectId: string): { db: MockDatabase; project: ProjectDto } {
  const user = requireUser();
  const db = readDb();
  const project = db.projects.find(
    (item) => item.id === projectId && item.userId === user.id && !item.deletedAt,
  );
  if (!project) {
    throw new ApiError('Projeto não encontrado.', 404, 'NOT_FOUND');
  }
  return { db, project };
}

function saveProject(db: MockDatabase, project: ProjectDto): ProjectDto {
  const next = { ...project, updatedAt: nowIso() };
  db.projects = db.projects.map((item) => (item.id === next.id ? next : item));
  writeDb(db);
  return next;
}

function debitCredits(amount: number): void {
  const user = requireUser();
  const db = readDb();
  db.users = db.users.map((item) =>
    item.id === user.id
      ? { ...item, credits: Math.max(0, item.credits - amount), updatedAt: nowIso() }
      : item,
  );
  writeDb(db);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function runJob(
  job: RenderJobDto,
  work: () => void,
): Promise<void> {
  jobs.set(job.id, { ...job, status: 'PROCESSING', progress: 8, updatedAt: nowIso() });

  for (const progress of [24, 47, 68, 86]) {
    await delay(280);
    const current = jobs.get(job.id);
    if (!current) return;
    jobs.set(job.id, { ...current, progress, updatedAt: nowIso() });
  }

  try {
    work();
    const current = jobs.get(job.id);
    if (!current) return;
    jobs.set(job.id, {
      ...current,
      status: 'COMPLETED',
      progress: 100,
      updatedAt: nowIso(),
    });
  } catch (error) {
    const current = jobs.get(job.id);
    if (!current) return;
    jobs.set(job.id, {
      ...current,
      status: 'FAILED',
      error: error instanceof Error ? error.message : 'Falha no job',
      updatedAt: nowIso(),
    });
  }
}

function attachJob(project: ProjectDto, job: RenderJobDto): ProjectDto {
  return {
    ...project,
    jobs: [job, ...(project.jobs ?? []).filter((item) => item.id !== job.id)],
  };
}

export const mockApi = {
  async login(input: AuthCredentials): Promise<AuthSession> {
    await delay(220);
    const db = readDb();
    const user = db.users.find(
      (item) => item.email.toLowerCase() === input.email.trim().toLowerCase(),
    );
    if (!user || user.password !== input.password) {
      throw new ApiError('E-mail ou senha inválidos.', 401, 'INVALID_CREDENTIALS');
    }
    return { token: `mock.${user.id}`, user: publicUser(user) };
  },

  async register(input: AuthCredentials): Promise<AuthSession> {
    await delay(260);
    const email = input.email.trim().toLowerCase();
    if (!email || input.password.length < 6) {
      throw new ApiError('Informe um e-mail válido e senha com 6+ caracteres.', 400, 'VALIDATION');
    }

    const db = readDb();
    if (db.users.some((item) => item.email === email)) {
      throw new ApiError('Este e-mail já está cadastrado.', 409, 'EMAIL_TAKEN');
    }

    const timestamp = nowIso();
    const user: MockUserRecord = {
      id: createId('user'),
      email,
      name: input.name?.trim() || email.split('@')[0] || 'Criador',
      credits: 100,
      password: input.password,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    db.users.push(user);
    writeDb(db);
    return { token: `mock.${user.id}`, user: publicUser(user) };
  },

  async me(): Promise<UserDto> {
    await delay(80);
    return publicUser(requireUser());
  },

  async listProjects(): Promise<ProjectDto[]> {
    await delay(160);
    const user = requireUser();
    return readDb()
      .projects.filter((project) => project.userId === user.id && !project.deletedAt)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async createProject(input: CreateProjectInput): Promise<ProjectDto> {
    await delay(220);
    const user = requireUser();
    const db = readDb();
    const timestamp = nowIso();
    const project: ProjectDto = {
      id: createId('proj'),
      userId: user.id,
      title: input.title?.trim() || input.topic.trim(),
      topic: input.topic.trim(),
      niche: input.niche,
      language: input.language,
      visualStyle: input.visualStyle,
      targetDurationSec: input.targetDurationSec,
      voiceId: null,
      captionConfig: { ...DEFAULT_CAPTION_CONFIG },
      musicTrackKey: null,
      musicVolume: 0.15,
      status: 'DRAFT',
      outputVideoKey: null,
      scenes: [],
      jobs: [],
      deletedAt: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    db.projects.unshift(project);
    writeDb(db);
    return project;
  },

  async getProject(projectId: string): Promise<ProjectDto> {
    await delay(120);
    const { project } = getOwnedProject(projectId);
    const liveJobs = (project.jobs ?? []).map((job) => jobs.get(job.id) ?? job);
    return {
      ...project,
      scenes: [...(project.scenes ?? [])].sort((a, b) => a.order - b.order),
      jobs: liveJobs,
    };
  },

  async updateProject(
    projectId: string,
    input: UpdateProjectInput,
  ): Promise<ProjectDto> {
    await delay(100);
    const { db, project } = getOwnedProject(projectId);
    return saveProject(db, { ...project, ...input });
  },

  async deleteProject(projectId: string): Promise<void> {
    await delay(140);
    const { db, project } = getOwnedProject(projectId);
    saveProject(db, { ...project, deletedAt: nowIso() });
  },

  async duplicateProject(projectId: string): Promise<ProjectDto> {
    await delay(180);
    const { db, project } = getOwnedProject(projectId);
    const timestamp = nowIso();
    const copyId = createId('proj');
    const copy: ProjectDto = {
      ...project,
      id: copyId,
      title: `${project.title} (cópia)`,
      status: project.status === 'COMPLETED' ? 'READY' : project.status,
      outputVideoKey: null,
      jobs: [],
      scenes: (project.scenes ?? []).map((scene) => ({
        ...scene,
        id: createId('scene'),
        projectId: copyId,
        createdAt: timestamp,
        updatedAt: timestamp,
      })),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    db.projects.unshift(copy);
    writeDb(db);
    return copy;
  },

  async generateScript(projectId: string): Promise<ProjectDto> {
    await delay(280);
    const { db, project } = getOwnedProject(projectId);
    debitCredits(4);
    const timestamp = nowIso();
    const scenes: SceneDto[] = generateScriptBlocks(project.topic, project.niche).map(
      (block) => ({
        id: createId('scene'),
        projectId,
        order: block.order,
        label: block.label,
        narrationText: block.narrationText,
        visualPrompt: block.visualPrompt,
        audioKey: null,
        audioUrl: null,
        durationMs: null,
        timestamps: null,
        mediaKey: null,
        mediaUrl: null,
        mediaType: 'image',
        motionEffect: 'ZOOM_IN',
        createdAt: timestamp,
        updatedAt: timestamp,
      }),
    );

    return saveProject(db, {
      ...project,
      scenes,
      status: 'DRAFT',
    });
  },

  async updateScene(
    projectId: string,
    sceneId: string,
    input: UpdateSceneInput,
  ): Promise<SceneDto> {
    await delay(80);
    const { db, project } = getOwnedProject(projectId);
    const scenes = [...(project.scenes ?? [])];
    const index = scenes.findIndex((scene) => scene.id === sceneId);
    if (index < 0) {
      throw new ApiError('Bloco não encontrado.', 404, 'NOT_FOUND');
    }

    const current = scenes[index]!;
    const next: SceneDto = {
      ...current,
      ...input,
      timestamps: input.timestamps ?? current.timestamps,
      updatedAt: nowIso(),
    };
    scenes[index] = next;
    saveProject(db, { ...project, scenes });
    return next;
  },

  async rewriteScene(
    projectId: string,
    sceneId: string,
    input: RewriteSceneInput,
  ): Promise<SceneDto> {
    await delay(320);
    const { project } = getOwnedProject(projectId);
    const scene = (project.scenes ?? []).find((item) => item.id === sceneId);
    if (!scene) {
      throw new ApiError('Bloco não encontrado.', 404, 'NOT_FOUND');
    }

    debitCredits(2);
    const instruction = input.instruction.trim() || 'Deixe o bloco mais direto.';
    return this.updateScene(projectId, sceneId, {
      narrationText: `${scene.narrationText.replace(/\.$/, '')}. ${instruction}`,
      visualPrompt: `${scene.visualPrompt}. ${instruction}`,
    });
  },

  async createScene(
    projectId: string,
    input: CreateSceneInput = {},
  ): Promise<ProjectDto> {
    await delay(120);
    const { db, project } = getOwnedProject(projectId);
    const timestamp = nowIso();
    const scenes = [...(project.scenes ?? [])];
    scenes.push({
      id: createId('scene'),
      projectId,
      order: scenes.length,
      label: input.label?.trim() || 'Desenvolvimento',
      narrationText: input.narrationText?.trim() || 'Novo bloco narrativo.',
      visualPrompt:
        input.visualPrompt?.trim() ||
        `Cena vertical 9:16 no estilo ${project.visualStyle}`,
      audioKey: null,
      audioUrl: null,
      durationMs: null,
      timestamps: null,
      mediaKey: null,
      mediaUrl: null,
      mediaType: 'image',
      motionEffect: 'ZOOM_IN',
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    return saveProject(db, { ...project, scenes });
  },

  async deleteScene(projectId: string, sceneId: string): Promise<ProjectDto> {
    await delay(100);
    const { db, project } = getOwnedProject(projectId);
    const scenes = (project.scenes ?? [])
      .filter((scene) => scene.id !== sceneId)
      .map((scene, index) => ({ ...scene, order: index }));
    return saveProject(db, { ...project, scenes });
  },

  async reorderScenes(
    projectId: string,
    input: ReorderScenesInput,
  ): Promise<ProjectDto> {
    await delay(80);
    const { db, project } = getOwnedProject(projectId);
    const byId = new Map((project.scenes ?? []).map((scene) => [scene.id, scene]));
    const scenes = input.sceneIds
      .map((id, index) => {
        const scene = byId.get(id);
        return scene ? { ...scene, order: index, updatedAt: nowIso() } : null;
      })
      .filter((scene): scene is SceneDto => Boolean(scene));
    return saveProject(db, { ...project, scenes });
  },

  async listVoices(language?: string) {
    await delay(80);
    return language
      ? MOCK_VOICES.filter((voice) => voice.language === language)
      : MOCK_VOICES;
  },

  async generateVoice(
    projectId: string,
    input: GenerateVoiceInput = {},
  ): Promise<JobEnqueueResponse> {
    const { db, project } = getOwnedProject(projectId);
    const job = createJob(projectId, 'GENERATE_VOICE');
    jobs.set(job.id, job);
    saveProject(db, attachJob({ ...project, status: 'GENERATING' }, job));
    debitCredits(6);

    void runJob(job, () => {
      const latest = getOwnedProject(projectId);
      const voiceId = input.voiceId || latest.project.voiceId || MOCK_VOICES[0]!.id;
      const targetIds = new Set(
        input.sceneIds?.length
          ? input.sceneIds
          : (latest.project.scenes ?? []).map((scene) => scene.id),
      );
      const speed = input.speed && input.speed > 0 ? input.speed : 1;
      const scenes = (latest.project.scenes ?? []).map((scene) => {
        if (!targetIds.has(scene.id)) return scene;
        const words = scene.narrationText.trim().split(/\s+/).filter(Boolean).length;
        const durationMs = Math.max(1800, Math.round((words * 380) / speed));
        return {
          ...scene,
          audioKey: `audio/${projectId}/${scene.id}.wav`,
          audioUrl: createSilentWavDataUri(durationMs),
          durationMs,
          timestamps: buildWordTimestamps(scene.narrationText, durationMs),
          updatedAt: nowIso(),
        };
      });
      saveProject(latest.db, {
        ...latest.project,
        voiceId,
        scenes,
        status: 'READY',
      });
    });

    return { job };
  },

  async generateScenes(
    projectId: string,
    input: GenerateScenesInput = {},
  ): Promise<JobEnqueueResponse> {
    const { db, project } = getOwnedProject(projectId);
    const job = createJob(projectId, 'GENERATE_SCENES');
    jobs.set(job.id, job);
    saveProject(db, attachJob({ ...project, status: 'GENERATING' }, job));
    debitCredits(8);

    void runJob(job, () => {
      const latest = getOwnedProject(projectId);
      const targetIds = new Set(
        input.sceneIds?.length
          ? input.sceneIds
          : (latest.project.scenes ?? []).map((scene) => scene.id),
      );
      const scenes = (latest.project.scenes ?? []).map((scene, index) => {
        if (!targetIds.has(scene.id)) return scene;
        return {
          ...scene,
          mediaKey: `media/${projectId}/${scene.id}.webp`,
          mediaUrl: mediaForIndex(index),
          mediaType: 'image' as const,
          updatedAt: nowIso(),
        };
      });
      saveProject(latest.db, {
        ...latest.project,
        scenes,
        status: 'READY',
      });
    });

    return { job };
  },

  async uploadSceneMedia(
    projectId: string,
    sceneId: string,
    file: File,
  ): Promise<SceneDto> {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new ApiError('Falha ao ler o arquivo.', 400, 'UPLOAD'));
      reader.readAsDataURL(file);
    });

    const mediaType: SceneMediaType = file.type.startsWith('video/')
      ? 'video'
      : 'image';
    const { db, project } = getOwnedProject(projectId);
    const scenes: SceneDto[] = (project.scenes ?? []).map((scene) =>
      scene.id === sceneId
        ? {
            ...scene,
            mediaKey: `uploads/${projectId}/${sceneId}`,
            mediaUrl: dataUrl,
            mediaType,
            updatedAt: nowIso(),
          }
        : scene,
    );
    saveProject(db, { ...project, scenes });
    const updated = scenes.find((scene) => scene.id === sceneId);
    if (!updated) {
      throw new ApiError('Bloco não encontrado.', 404, 'NOT_FOUND');
    }
    return updated;
  },

  async renderProject(projectId: string): Promise<JobEnqueueResponse> {
    const { db, project } = getOwnedProject(projectId);
    const job = createJob(projectId, 'RENDER_VIDEO');
    jobs.set(job.id, job);
    saveProject(db, attachJob({ ...project, status: 'RENDERING' }, job));
    debitCredits(10);

    void runJob(job, () => {
      const latest = getOwnedProject(projectId);
      const blob = createPlaceholderMp4Blob();
      const url = URL.createObjectURL(blob);
      downloadUrls.set(projectId, url);
      saveProject(latest.db, {
        ...latest.project,
        status: 'COMPLETED',
        outputVideoKey: `renders/${projectId}.mp4`,
      });
    });

    return { job };
  },

  async getJob(projectId: string, jobId: string): Promise<RenderJobDto> {
    await delay(60);
    getOwnedProject(projectId);
    const job = jobs.get(jobId);
    if (!job) {
      throw new ApiError('Job não encontrado.', 404, 'NOT_FOUND');
    }
    return job;
  },

  async download(projectId: string): Promise<DownloadResponse> {
    await delay(80);
    const { project } = getOwnedProject(projectId);
    if (!project.outputVideoKey) {
      throw new ApiError('O vídeo ainda não foi exportado.', 409, 'NOT_READY');
    }

    let url = downloadUrls.get(projectId);
    if (!url) {
      url = URL.createObjectURL(createPlaceholderMp4Blob());
      downloadUrls.set(projectId, url);
    }

    return {
      url,
      filename: `${project.title.replace(/\s+/g, '-').toLowerCase()}.mp4`,
    };
  },
};

export function ensureDemoAccount(): void {
  const db = readDb();
  if (!db.users.some((user) => user.email === createDemoUser().email)) {
    const demo = createDemoUser();
    db.users.push(demo);
    writeDb(db);
  }
}
