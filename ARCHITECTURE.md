# ARCHITECTURE.md — Viloop MVP

## 1. Stack Tecnológica
- **Monorepo:** `pnpm workspaces` + `Turborepo`
- **Frontend (`apps/web`):** Next.js (App Router), TypeScript, Tailwind CSS, Lucide React, `@remotion/player`
- **Backend (`apps/api`):** NestJS, TypeScript, Prisma ORM, BullMQ (Redis)
- **Motor de Vídeo (`packages/video`):** Remotion (compartilhado entre preview no front e render no worker)
- **Banco de Dados:** PostgreSQL
- **Storage de Mídia:** AWS S3 (via interface desacoplada `IStorageProvider`)
- **Filas & Cache:** Redis + BullMQ

---

## 2. Estrutura do Monorepo

```text
viloop/
├── apps/
│   ├── web/                          # Next.js App Router
│   │   ├── src/
│   │   │   ├── app/                  # (auth), dashboard, studio/[projectId]
│   │   │   ├── components/           # UI, StudioTabs, SceneCard, VideoPreview
│   │   │   └── lib/                  # API client tipado, hooks, polling/SSE
│   │   └── package.json
│   │
│   └── api/                          # NestJS
│       ├── prisma/
│       │   └── schema.prisma
│       ├── src/
│       │   ├── common/               # Guards, filtros, decorators, config
│       │   ├── modules/              # Domínio e regras de negócio (SEM SDKs externos)
│       │   │   ├── auth/
│       │   │   ├── projects/         # Projetos e blocos (scenes)
│       │   │   ├── script/           # Use cases + port IScriptGenerator
│       │   │   ├── voice/            # Use cases + port ITtsProvider
│       │   │   ├── scenes/           # Use cases + port IImageGenerator
│       │   │   ├── render/           # Fila BullMQ + Remotion render processor
│       │   │   └── credits/          # Ledger simples de créditos
│       │   └── infra/                # Implementações concretas (Adapters)
│       │       ├── database/         # PrismaModule / PrismaService
│       │       ├── queue/            # BullMQ config
│       │       ├── storage/          # S3StorageAdapter (implements IStorageProvider)
│       │       ├── llm/              # OpenAiScriptAdapter / GeminiScriptAdapter
│       │       ├── tts/              # ElevenLabsTtsAdapter / OpenAiTtsAdapter
│       │       └── image/            # FluxImageAdapter / OpenAiImageAdapter
│       └── package.json
│
├── packages/
│   ├── video/                        # Composições Remotion (React)
│   │   └── src/
│   │       ├── compositions/         # ShortVideoComposition.tsx
│   │       ├── components/           # SceneLayer, DynamicCaptions, MotionWrapper
│   │       └── types.ts              # VideoCompositionProps (contrato de render)
│   └── shared/                       # Tipos compartilhados, enums, Zod/DTO schemas
│       └── src/
│
├── turbo.json
└── pnpm-workspace.yaml
```

---

## 3. Princípios SOLID & Contratos (Ports & Adapters)

Regra obrigatória no `apps/api`: **nenhum arquivo dentro de `src/modules/` pode importar SDKs externos** (`@aws-sdk/*`, `openai`, `elevenlabs`, etc.). Toda integração externa ocorre exclusivamente em `src/infra/` implementando interfaces definidas nos domínios e injetadas via `Symbol` tokens do NestJS.

### 3.1. `IScriptGenerator`
```typescript
export const SCRIPT_GENERATOR = Symbol('SCRIPT_GENERATOR');

export interface GeneratedSceneBlock {
  order: number;
  label: string;         // Ex: "Gancho", "Contexto", "Tensão", "Fecho"
  narrationText: string;
  visualPrompt: string;  // Prompt sugerido para a cena 9:16
}

export interface IScriptGenerator {
  generate(params: {
    topic: string;
    niche: string;
    language: string;
    targetDurationSec: number;
    visualStyle: string;
  }): Promise<{ title: string; scenes: GeneratedSceneBlock[] }>;

  rewriteBlock(params: {
    currentText: string;
    instruction: string;
    context: string;
    language: string;
  }): Promise<{ narrationText: string; visualPrompt: string }>;
}
```

### 3.2. `ITtsProvider`
```typescript
export const TTS_PROVIDER = Symbol('TTS_PROVIDER');

export interface WordTimestamp {
  word: string;
  startMs: number;
  endMs: number;
}

export interface TtsOutput {
  audioBuffer: Buffer;
  mimeType: string;
  durationMs: number;
  timestamps: WordTimestamp[];
}

export interface VoiceOption {
  id: string;
  name: string;
  language: string;
  tone: string;
  previewUrl?: string;
}

export interface ITtsProvider {
  listVoices(language?: string): Promise<VoiceOption[]>;
  synthesize(params: {
    text: string;
    voiceId: string;
    language: string;
    speed?: number;
  }): Promise<TtsOutput>;
}
```

### 3.3. `IImageGenerator`
```typescript
export const IMAGE_GENERATOR = Symbol('IMAGE_GENERATOR');

export interface IImageGenerator {
  generate(params: {
    prompt: string;
    style: string;
    aspectRatio: '9:16';
  }): Promise<{ imageBuffer: Buffer; mimeType: string }>;
}
```

### 3.4. `IStorageProvider`
```typescript
export const STORAGE_PROVIDER = Symbol('STORAGE_PROVIDER');

export interface IStorageProvider {
  upload(params: {
    key: string;
    body: Buffer;
    contentType: string;
  }): Promise<{ key: string; url: string }>;

  getSignedUrl(key: string, expiresInSec?: number): Promise<string>;
  delete(key: string): Promise<void>;
}
```

---

## 4. Modelagem Inicial do Banco (`apps/api/prisma/schema.prisma`)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum ProjectStatus {
  DRAFT
  GENERATING
  READY
  RENDERING
  COMPLETED
  FAILED
}

enum MotionEffect {
  ZOOM_IN
  ZOOM_OUT
  ZOOM_THROUGH
  PAN_LEFT
  PAN_RIGHT
  STATIC
}

enum JobType {
  GENERATE_VOICE
  GENERATE_SCENES
  RENDER_VIDEO
}

enum JobStatus {
  QUEUED
  PROCESSING
  COMPLETED
  FAILED
}

model User {
  id           String        @id @default(cuid())
  email        String        @unique
  name         String?
  passwordHash String?
  credits      Int           @default(100)
  projects     Project[]
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt
}

model Project {
  id                String        @id @default(cuid())
  userId            String
  user              User          @relation(fields: [userId], references: [id], onDelete: Restrict)
  title             String
  topic             String
  niche             String
  language          String        @default("pt-BR")
  visualStyle       String
  targetDurationSec Int           @default(45)
  voiceId           String?
  captionConfig     Json?         // { preset, highlightColor, fontSize, positionY }
  musicTrackKey     String?
  musicVolume       Float         @default(0.15)
  status            ProjectStatus @default(DRAFT)
  outputVideoKey    String?       // Chave do MP4 final no S3
  scenes            Scene[]
  jobs              RenderJob[]
  deletedAt         DateTime?
  createdAt         DateTime      @default(now())
  updatedAt         DateTime      @updatedAt

  @@index([userId, deletedAt])
}

model Scene {
  id            String       @id @default(cuid())
  projectId     String
  project       Project      @relation(fields: [projectId], references: [id], onDelete: Restrict)
  order         Int
  label         String       // Ex: "Gancho", "Contexto", "Tensão", "Fecho"
  narrationText String
  visualPrompt  String
  audioKey      String?      // Chave S3 do áudio do bloco
  durationMs    Int?
  timestamps    Json?        // WordTimestamp[] — editável pelo usuário na Etapa 4
  mediaKey      String?      // Chave S3 da imagem/vídeo 9:16
  mediaType     String       @default("image") // "image" | "video"
  motionEffect  MotionEffect @default(ZOOM_IN)
  createdAt     DateTime     @default(now())
  updatedAt     DateTime     @updatedAt

  @@index([projectId, order])
}

model RenderJob {
  id         String    @id @default(cuid())
  projectId  String?
  project    Project?  @relation(fields: [projectId], references: [id], onDelete: SetNull)
  type       JobType
  status     JobStatus @default(QUEUED)
  progress   Int       @default(0) // 0..100
  error      String?
  createdAt  DateTime  @default(now())
  updatedAt  DateTime  @updatedAt

  @@index([projectId])
}
```

---

## 5. Contratos de API Principais (`apps/api`)

### Projetos & Roteiro
- `POST /projects` — Cria projeto e já pode disparar geração inicial de roteiro.
- `GET /projects` — Lista projetos do usuário autenticado.
- `GET /projects/:id` — Retorna projeto completo com `scenes` ordenadas e URLs assinadas do S3.
- `PATCH /projects/:id` — Atualiza configurações globais (título, `voiceId`, `captionConfig`, trilha).
- `POST /projects/:id/script/generate` — Gera ou regenera blocos de roteiro via `IScriptGenerator`.
- `PATCH /projects/:id/scenes/:sceneId` — Atualiza texto, prompt visual, `motionEffect` ou `timestamps` (correção de legenda).
- `POST /projects/:id/scenes/:sceneId/rewrite` — Reescreve bloco específico com IA.

### Voz, Cenas & Upload
- `GET /voices` — Lista vozes disponíveis via `ITtsProvider`.
- `POST /projects/:id/voice/generate` — Enfileira geração de áudio + timestamps (para todos os blocos ou lista de `sceneIds`).
- `POST /projects/:id/scenes/generate` — Enfileira geração de cenas 9:16 (todos os blocos ou `sceneIds` específicos).
- `POST /projects/:id/scenes/:sceneId/media` — Upload de mídia própria (multipart → S3).

### Renderização & Status
- `POST /projects/:id/render` — Enfileira job `RENDER_VIDEO` no BullMQ.
- `GET /projects/:id/jobs/:jobId` — Retorna status e progresso (`0..100`) do job (ou endpoint SSE `/projects/:id/events`).
- `GET /projects/:id/download` — Retorna URL assinada do S3 para download do MP4 final.

---

## 6. Contrato Compartilhado de Vídeo (`packages/video`)

Tanto o **Remotion Player** (`apps/web`) quanto o **Remotion Renderer** (`apps/api`) recebem exatamente o mesmo objeto `VideoCompositionProps` (definido em `packages/shared` e consumido por `packages/video`):

```typescript
export interface VideoCompositionProps {
  fps: 30 | 60;
  width: 1080;
  height: 1920;
  captionConfig: {
    preset: 'impact-dark' | 'minimal-clean' | 'highlight-neon';
    highlightColor: string;
    fontSize: number;
    positionY: number; // percentual da tela
  };
  musicUrl?: string;
  musicVolume: number;
  scenes: Array<{
    id: string;
    mediaUrl: string;
    mediaType: 'image' | 'video';
    audioUrl: string;
    durationMs: number;
    motionEffect: 'ZOOM_IN' | 'ZOOM_OUT' | 'ZOOM_THROUGH' | 'PAN_LEFT' | 'PAN_RIGHT' | 'STATIC';
    timestamps: Array<{ word: string; startMs: number; endMs: number }>;
  }>;
}
```
> **Regra de ouro:** O `apps/web` e o `apps/api` nunca duplicam lógica de animação ou legenda. Tudo que aparece no vídeo mora em `packages/video`.

---

## 7. Estratégia de Execução Paralela no Orca (Worktrees)

1. **Primeiro passo (sequencial na branch `main`):**
   Inicializar o monorepo (`pnpm` + `Turborepo`), configurar `apps/web`, `apps/api`, `packages/shared`, `packages/video`, o `docker-compose.yml` (PostgreSQL + Redis) e rodar a primeira migration do Prisma.

2. **Depois do scaffold pronto, abrir worktrees paralelos por fronteira clara:**
   - **Worktree A (`feat/infra-adapters`):** Implementar `S3StorageAdapter` + adaptadores iniciais (`IScriptGenerator`, `ITtsProvider`, `IImageGenerator`) com testes unitários/mock.
   - **Worktree B (`feat/api-studio-pipeline`):** Implementar os módulos NestJS (`projects`, `script`, `voice`, `scenes`, `render` + filas BullMQ) usando apenas as interfaces (Ports).
   - **Worktree C (`feat/video-engine`):** Construir as composições Remotion em `packages/video` (cenas 9:16, efeitos de movimento, legendas dinâmicas palavra por palavra) testando com dados mockados.
   - **Worktree D (`feat/web-studio-ui`):** Construir o Dashboard e o Estúdio em `apps/web` (4 abas + Remotion Player) seguindo a estética dark mode da landing page `viloop.com.br`.