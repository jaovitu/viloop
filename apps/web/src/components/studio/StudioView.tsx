'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PlayerRef } from '@remotion/player';
import {
  DEFAULT_CAPTION_CONFIG,
  VIDEO_DEFAULTS,
  type CaptionConfig,
  type MotionEffect,
  type ProjectDto,
  type SceneDto,
  type VoiceOption,
} from '@viloop/shared';
import { ArrowLeft, Download } from 'lucide-react';
import { AppChrome } from '@/components/layout/AppChrome';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { api, ApiError, pollJob } from '@/lib/api';
import type { UpdateSceneInput } from '@/lib/api/types';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/cn';
import {
  compositionDurationMs,
  sceneStartMs,
  toCompositionProps,
} from '@/lib/composition';
import { formatDurationMs } from '@/lib/labels';
import { CaptionsTab } from './CaptionsTab';
import { ScenesTab } from './ScenesTab';
import { ScriptTab } from './ScriptTab';
import { VideoPreview } from './VideoPreview';
import { VoiceTab } from './VoiceTab';

const TABS = [
  { id: 'script', label: 'Roteiro', index: '1' },
  { id: 'voice', label: 'Voz', index: '2' },
  { id: 'scenes', label: 'Cenas', index: '3' },
  { id: 'captions', label: 'Legendas', index: '4' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function StudioView({ projectId }: { projectId: string }) {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const playerRef = useRef<PlayerRef>(null);
  const saveTimers = useRef<Record<string, number>>({});
  const [project, setProject] = useState<ProjectDto | null>(null);
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [tab, setTab] = useState<TabId>('script');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [voiceSpeed, setVoiceSpeed] = useState(1);
  const [jobProgress, setJobProgress] = useState<number | null>(null);
  const [exportProgress, setExportProgress] = useState<number | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState('viloop.mp4');

  const scenes = useMemo(
    () => [...(project?.scenes ?? [])].sort((a, b) => a.order - b.order),
    [project],
  );

  const composition = useMemo(
    () => (project ? toCompositionProps(project) : null),
    [project],
  );

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      window.location.replace('/login');
      return;
    }

    let cancelled = false;
    setLoading(true);
    Promise.all([api.getProject(projectId), api.listVoices()])
      .then(([nextProject, nextVoices]) => {
        if (cancelled) return;
        setProject(nextProject);
        setVoices(nextVoices);
        setSelectedId(nextProject.scenes?.[0]?.id ?? null);
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(
            caught instanceof ApiError
              ? caught.message
              : 'Não foi possível abrir o estúdio.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, projectId, user]);

  function patchLocalScene(sceneId: string, patch: Partial<SceneDto>) {
    setProject((current) => {
      if (!current) return current;
      return {
        ...current,
        scenes: (current.scenes ?? []).map((scene) =>
          scene.id === sceneId ? { ...scene, ...patch } : scene,
        ),
      };
    });
  }

  function scheduleSceneSave(sceneId: string, patch: UpdateSceneInput) {
    window.clearTimeout(saveTimers.current[sceneId]);
    saveTimers.current[sceneId] = window.setTimeout(() => {
      void api.updateScene(projectId, sceneId, patch).catch((caught: unknown) => {
        setError(caught instanceof ApiError ? caught.message : 'Falha ao salvar o bloco.');
      });
    }, 350);
  }

  function seekToScene(sceneId: string) {
    setSelectedId(sceneId);
    if (!project) return;
    const startMs = sceneStartMs(scenes, sceneId);
    const frame = Math.round((startMs / 1000) * VIDEO_DEFAULTS.fps);
    playerRef.current?.seekTo(frame);
  }

  async function reloadProject() {
    const next = await api.getProject(projectId);
    setProject(next);
    setSelectedId((current) => current ?? next.scenes?.[0]?.id ?? null);
    await refreshUser();
    return next;
  }

  async function runJob(
    start: () => Promise<{ job: { id: string } }>,
    onProgress: (value: number) => void,
  ) {
    setBusy(true);
    setError(null);
    onProgress(0);
    try {
      const { job } = await start();
      await pollJob(projectId, job.id, {
        onProgress: (current) => onProgress(current.progress),
      });
      await reloadProject();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'O job falhou.');
    } finally {
      setBusy(false);
      onProgress(-1);
    }
  }

  async function exportVideo() {
    setDownloadUrl(null);
    await runJob(
      () => api.renderProject(projectId),
      (value) => setExportProgress(value < 0 ? null : value),
    );
    try {
      const file = await api.download(projectId);
      setDownloadUrl(file.url);
      setDownloadName(file.filename);
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : 'Não foi possível preparar o download.',
      );
    }
  }

  if (loading || authLoading) {
    return (
      <AppChrome title="Estúdio" meta={projectId}>
        <div className="h-[640px] animate-pulse rounded-xl border border-line bg-surface" />
      </AppChrome>
    );
  }

  if (!project || !composition) {
    return (
      <AppChrome title="Estúdio" meta={projectId}>
        <p className="text-[14px] text-danger">{error ?? 'Projeto não encontrado.'}</p>
        <Link href="/dashboard" className="mt-4 inline-flex text-[13px] text-mute hover:text-ink">
          Voltar ao dashboard
        </Link>
      </AppChrome>
    );
  }

  const captionConfig = project.captionConfig ?? DEFAULT_CAPTION_CONFIG;
  const durationMs = compositionDurationMs(project);

  return (
    <AppChrome
      title={project.title}
      meta={`${project.niche} · ${project.language} · ${project.targetDurationSec}s`}
      actions={<StatusBadge status={project.status} />}
    >
      <div className="overflow-hidden rounded-xl border border-white/[0.09] bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-header px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-mute hover:bg-white/[0.04] hover:text-ink"
              aria-label="Voltar"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-white/[0.12]" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/[0.12]" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/[0.12]" />
            </div>
            <span className="hidden h-3.5 w-px bg-white/[0.08] sm:inline-block" />
            <span className="font-mono-tech truncate text-[12px] text-mute">
              {project.niche.toLowerCase()} /{' '}
              <span className="text-ink">{project.id}</span>
            </span>
          </div>
          <div
            role="tablist"
            aria-label="Etapas do estúdio"
            className="grid w-full grid-cols-4 gap-1 rounded-lg border border-white/[0.07] bg-canvas p-1 sm:flex sm:w-auto"
          >
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={cn(
                  'rounded-md px-1.5 py-1 text-[11px] font-medium sm:px-2.5 sm:text-[12px]',
                  tab === item.id ? 'bg-accent text-ink' : 'text-mute hover:text-ink',
                )}
                onClick={() => setTab(item.id)}
              >
                <span className="font-mono-tech mr-1 opacity-70">{item.index}.</span>
                {item.label}
              </button>
            ))}
          </div>
          <div className="hidden items-center gap-2 lg:flex">
            <span className="font-mono-tech rounded border border-line bg-raised px-2 py-0.5 text-[11px] text-mute">
              9:16 · 1080×1920 · 30fps
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-[#3b82f6]/30 bg-[#3b82f6]/10 px-2 py-0.5 text-[11px] font-medium text-[#93c5fd]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#3b82f6]" />
              Sincronizado
            </span>
          </div>
        </div>

        {error ? (
          <p className="border-b border-danger/20 bg-danger/10 px-4 py-2 text-[13px] text-danger">
            {error}
          </p>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <section className="border-b border-line p-4 lg:col-span-7 lg:border-r lg:border-b-0">
            {tab === 'script' ? (
              <ScriptTab
                scenes={scenes}
                selectedId={selectedId}
                busy={busy}
                onSelect={seekToScene}
                onChangeText={(sceneId, text) => {
                  patchLocalScene(sceneId, { narrationText: text });
                  scheduleSceneSave(sceneId, { narrationText: text });
                }}
                onRewrite={(sceneId) => {
                  void (async () => {
                    setBusy(true);
                    try {
                      const scene = await api.rewriteScene(projectId, sceneId, {
                        instruction: 'Reescreva com mais retenção, mantendo o sentido.',
                      });
                      patchLocalScene(sceneId, scene);
                      await refreshUser();
                    } catch (caught) {
                      setError(
                        caught instanceof ApiError
                          ? caught.message
                          : 'Falha ao reescrever o bloco.',
                      );
                    } finally {
                      setBusy(false);
                    }
                  })();
                }}
                onRewriteAll={() => {
                  void (async () => {
                    setBusy(true);
                    try {
                      await api.generateScript(projectId);
                      await reloadProject();
                    } catch (caught) {
                      setError(
                        caught instanceof ApiError
                          ? caught.message
                          : 'Falha ao regenerar o roteiro.',
                      );
                    } finally {
                      setBusy(false);
                    }
                  })();
                }}
                onAdd={() => {
                  void api.createScene(projectId).then(setProject).catch((caught: unknown) => {
                    setError(
                      caught instanceof ApiError ? caught.message : 'Falha ao adicionar bloco.',
                    );
                  });
                }}
                onRemove={(sceneId) => {
                  void api.deleteScene(projectId, sceneId).then((next) => {
                    setProject(next);
                    if (selectedId === sceneId) {
                      setSelectedId(next.scenes?.[0]?.id ?? null);
                    }
                  });
                }}
                onMove={(sceneId, direction) => {
                  const ids = scenes.map((scene) => scene.id);
                  const index = ids.indexOf(sceneId);
                  const nextIndex = index + direction;
                  if (index < 0 || nextIndex < 0 || nextIndex >= ids.length) return;
                  const copy = [...ids];
                  const [moved] = copy.splice(index, 1);
                  copy.splice(nextIndex, 0, moved!);
                  void api.reorderScenes(projectId, { sceneIds: copy }).then(setProject);
                }}
              />
            ) : null}

            {tab === 'voice' ? (
              <VoiceTab
                voices={voices}
                voiceId={project.voiceId ?? voices[0]?.id ?? ''}
                speed={voiceSpeed}
                language={project.language}
                scenes={scenes}
                selectedId={selectedId}
                busy={busy}
                progress={jobProgress}
                onVoiceChange={(voiceId) => {
                  setProject({ ...project, voiceId });
                  void api.updateProject(projectId, { voiceId });
                }}
                onSpeedChange={setVoiceSpeed}
                onSelect={seekToScene}
                onGenerateAll={() =>
                  void runJob(
                    () =>
                      api.generateVoice(projectId, {
                        voiceId: project.voiceId ?? voices[0]?.id,
                        speed: voiceSpeed,
                      }),
                    (value) => setJobProgress(value < 0 ? null : value),
                  )
                }
                onGenerateOne={(sceneId) =>
                  void runJob(
                    () =>
                      api.generateVoice(projectId, {
                        sceneIds: [sceneId],
                        voiceId: project.voiceId ?? voices[0]?.id,
                        speed: voiceSpeed,
                      }),
                    (value) => setJobProgress(value < 0 ? null : value),
                  )
                }
              />
            ) : null}

            {tab === 'scenes' ? (
              <ScenesTab
                scenes={scenes}
                selectedId={selectedId}
                busy={busy}
                progress={jobProgress}
                musicVolume={project.musicVolume}
                onSelect={seekToScene}
                onPromptChange={(sceneId, visualPrompt) => {
                  patchLocalScene(sceneId, { visualPrompt });
                  scheduleSceneSave(sceneId, { visualPrompt });
                }}
                onMotionChange={(sceneId, motionEffect: MotionEffect) => {
                  patchLocalScene(sceneId, { motionEffect });
                  void api.updateScene(projectId, sceneId, { motionEffect });
                }}
                onUpload={(sceneId, file) => {
                  void api.uploadSceneMedia(projectId, sceneId, file).then((scene) => {
                    patchLocalScene(sceneId, scene);
                  });
                }}
                onGenerateAll={() =>
                  void runJob(
                    () => api.generateScenes(projectId),
                    (value) => setJobProgress(value < 0 ? null : value),
                  )
                }
                onGenerateOne={(sceneId) =>
                  void runJob(
                    () => api.generateScenes(projectId, { sceneIds: [sceneId] }),
                    (value) => setJobProgress(value < 0 ? null : value),
                  )
                }
                onMusicVolume={(musicVolume) => {
                  setProject({ ...project, musicVolume });
                  void api.updateProject(projectId, { musicVolume });
                }}
              />
            ) : null}

            {tab === 'captions' ? (
              <CaptionsTab
                config={captionConfig}
                scenes={scenes}
                selectedId={selectedId}
                onSelect={seekToScene}
                onConfigChange={(next: CaptionConfig) => {
                  setProject({ ...project, captionConfig: next });
                  void api.updateProject(projectId, { captionConfig: next });
                }}
                onWordChange={(sceneId, index, word) => {
                  const scene = scenes.find((item) => item.id === sceneId);
                  if (!scene?.timestamps) return;
                  const timestamps = scene.timestamps.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, word } : item,
                  );
                  patchLocalScene(sceneId, { timestamps });
                  scheduleSceneSave(sceneId, { timestamps });
                }}
              />
            ) : null}
          </section>

          <aside className="flex flex-col gap-4 p-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-medium">Preview 9:16</p>
              <p className="font-mono-tech text-[11px] text-dim">
                {formatDurationMs(durationMs)}
              </p>
            </div>
            <VideoPreview props={composition} playerRef={playerRef} />
            <div className="rounded-lg border border-line bg-[#0c0c0f] p-3">
              <Button className="w-full" loading={busy && exportProgress !== null} onClick={() => void exportVideo()}>
                Exportar vídeo 1080×1920
              </Button>
              {exportProgress !== null ? (
                <div className="mt-3">
                  <div className="mb-1 flex justify-between font-mono-tech text-[11px] text-dim">
                    <span>Renderização</span>
                    <span>{exportProgress}%</span>
                  </div>
                  <div className="h-1 overflow-hidden rounded-full bg-raised">
                    <div
                      className="h-full bg-accent transition-[width] duration-200"
                      style={{ width: `${exportProgress}%` }}
                    />
                  </div>
                </div>
              ) : null}
              {downloadUrl ? (
                <a
                  href={downloadUrl}
                  download={downloadName}
                  className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-line text-[13px] text-ink hover:bg-white/[0.04]"
                >
                  <Download className="h-4 w-4" />
                  Baixar MP4
                </a>
              ) : null}
            </div>
          </aside>
        </div>
      </div>
    </AppChrome>
  );
}
