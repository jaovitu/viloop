import {
  DEFAULT_CAPTION_CONFIG,
  type ProjectDto,
  type RenderJobDto,
  type SceneDto,
  type UserDto,
  type VoiceOption,
} from '@viloop/shared';
import { buildWordTimestamps } from '../composition';
import { createSilentWavDataUri } from './audio';

export const DEMO_EMAIL = 'demo@viloop.local';
export const DEMO_PASSWORD = 'viloop123';

export const MOCK_VOICES: VoiceOption[] = [
  {
    id: 'mateus-doc',
    name: 'Mateus',
    language: 'pt-BR',
    tone: 'Documentário',
  },
  {
    id: 'lia-misterio',
    name: 'Lia',
    language: 'pt-BR',
    tone: 'Investigativo',
  },
  {
    id: 'marcus-story',
    name: 'Marcus',
    language: 'en-US',
    tone: 'Deep Storytelling',
  },
  {
    id: 'diego-relato',
    name: 'Diego',
    language: 'es',
    tone: 'Relato Rápido',
  },
];

const SCENE_MEDIA = [
  '/scenes/scene-1.webp',
  '/scenes/scene-2.webp',
  '/scenes/scene-3.webp',
  '/scenes/scene-4.webp',
];

export interface MockUserRecord extends UserDto {
  password: string;
}

export interface MockDatabase {
  users: MockUserRecord[];
  projects: ProjectDto[];
}

function nowIso(): string {
  return new Date().toISOString();
}

export function createId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function createDemoUser(): MockUserRecord {
  const timestamp = nowIso();
  return {
    id: 'user_demo',
    email: DEMO_EMAIL,
    name: 'Operador Demo',
    credits: 100,
    password: DEMO_PASSWORD,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function sceneMedia(index: number): string {
  return SCENE_MEDIA[index % SCENE_MEDIA.length] ?? SCENE_MEDIA[0]!;
}

export function createDemoProject(userId: string): ProjectDto {
  const timestamp = nowIso();
  const projectId = 'proj_ponto_nemo';
  const blocks = [
    {
      label: 'Gancho',
      narrationText: 'Por que navios evitam este ponto no oceano?',
      visualPrompt:
        'Navio cargueiro isolado no Pacífico Sul, céu carregado, estética documental sombria, 9:16',
    },
    {
      label: 'Contexto',
      narrationText: 'O Ponto Nemo fica a 2.688 km de qualquer costa.',
      visualPrompt:
        'Curvatura da Terra vista do espaço, oceano escuro, isolamento absoluto, 9:16',
    },
    {
      label: 'Tensão',
      narrationText: 'Os humanos mais próximos estão no espaço.',
      visualPrompt:
        'Estação Espacial Internacional em órbita sobre a Terra noturna, 9:16 cinematográfico',
    },
    {
      label: 'Fecho',
      narrationText: 'É lá que agências derrubam satélites antigos.',
      visualPrompt:
        'Satélite em reentrada cortando a atmosfera sobre o oceano, 9:16',
    },
  ];

  const scenes: SceneDto[] = blocks.map((block, index) => {
    const durationMs = 4000;
    return {
      id: `scene_demo_${index + 1}`,
      projectId,
      order: index,
      label: block.label,
      narrationText: block.narrationText,
      visualPrompt: block.visualPrompt,
      audioKey: `audio/${projectId}/${index + 1}.wav`,
      audioUrl: createSilentWavDataUri(durationMs),
      durationMs,
      timestamps: buildWordTimestamps(block.narrationText, durationMs),
      mediaKey: `media/${projectId}/${index + 1}.webp`,
      mediaUrl: sceneMedia(index),
      mediaType: 'image',
      motionEffect: index === 3 ? 'ZOOM_THROUGH' : 'ZOOM_IN',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  });

  return {
    id: projectId,
    userId,
    title: 'Por que navios evitam o Ponto Nemo?',
    topic: 'Por que navios evitam o Ponto Nemo?',
    niche: 'Mistérios',
    language: 'pt-BR',
    visualStyle: 'Documentário Sombrio',
    targetDurationSec: 45,
    voiceId: 'mateus-doc',
    captionConfig: { ...DEFAULT_CAPTION_CONFIG },
    musicTrackKey: null,
    musicVolume: 0.15,
    status: 'READY',
    outputVideoKey: null,
    scenes,
    jobs: [],
    deletedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function createEmptyDatabase(): MockDatabase {
  const user = createDemoUser();
  return {
    users: [user],
    projects: [createDemoProject(user.id)],
  };
}

export function generateScriptBlocks(topic: string, niche: string) {
  const cleanTopic = topic.replace(/[?!.]+$/g, '').trim();
  return [
    {
      order: 0,
      label: 'Gancho',
      narrationText: `${cleanTopic}?`,
      visualPrompt: `Abertura cinematográfica sobre ${cleanTopic}, nicho ${niche}, vertical 9:16, alto contraste`,
    },
    {
      order: 1,
      label: 'Contexto',
      narrationText: `O que quase ninguém explica sobre ${cleanTopic.toLowerCase()}.`,
      visualPrompt: `Cena de contexto editorial, atmosfera ${niche.toLowerCase()}, 9:16`,
    },
    {
      order: 2,
      label: 'Tensão',
      narrationText: 'O detalhe que muda a leitura inteira da história.',
      visualPrompt: `Close dramático, tensão visual, estilo documental sombrio, 9:16`,
    },
    {
      order: 3,
      label: 'Desenvolvimento',
      narrationText: 'Quando as peças se encaixam, o padrão fica impossível de ignorar.',
      visualPrompt: `Montagem visual densa, luz recortada, 9:16`,
    },
    {
      order: 4,
      label: 'Fecho',
      narrationText: 'E é por isso que essa história continua voltando.',
      visualPrompt: `Encerramento em loop visual, mesmo enquadramento da abertura, 9:16`,
    },
  ];
}

export function createJob(
  projectId: string,
  type: RenderJobDto['type'],
): RenderJobDto {
  const timestamp = nowIso();
  return {
    id: createId('job'),
    projectId,
    type,
    status: 'QUEUED',
    progress: 0,
    error: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function mediaForIndex(index: number): string {
  return sceneMedia(index);
}
