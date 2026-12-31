'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Copy, Film, Plus, Trash2 } from 'lucide-react';
import type { ProjectDto } from '@viloop/shared';
import { AppChrome } from '@/components/layout/AppChrome';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate, LANGUAGE_LABEL } from '@/lib/labels';
import { CreateProjectModal } from './CreateProjectModal';

function thumbnailOf(project: ProjectDto): string | null {
  const first = [...(project.scenes ?? [])].sort((a, b) => a.order - b.order)[0];
  return first?.mediaUrl ?? null;
}

export function DashboardView() {
  const { user, loading: authLoading } = useAuth();
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ProjectDto | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      window.location.replace('/login');
      return;
    }

    let cancelled = false;
    setLoading(true);
    api
      .listProjects()
      .then((items) => {
        if (!cancelled) setProjects(items);
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(
            caught instanceof ApiError ? caught.message : 'Não foi possível listar os projetos.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, user]);

  async function duplicate(project: ProjectDto) {
    setBusyId(project.id);
    setError(null);
    try {
      const copy = await api.duplicateProject(project.id);
      setProjects((current) => [copy, ...current]);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Falha ao duplicar.');
    } finally {
      setBusyId(null);
    }
  }

  async function remove(project: ProjectDto) {
    setBusyId(project.id);
    setError(null);
    try {
      await api.deleteProject(project.id);
      setProjects((current) => current.filter((item) => item.id !== project.id));
      setPendingDelete(null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Falha ao excluir.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AppChrome
      title="Projetos"
      meta={user ? user.email : 'Carregando sessão'}
      actions={
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus className="h-3.5 w-3.5" />
          Novo projeto
        </Button>
      }
    >
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] tracking-[0.08em] text-dim uppercase">
            Estúdio
          </p>
          <h1 className="mt-1 text-[28px] font-semibold tracking-[-0.03em]">
            Vídeos do canal
          </h1>
        </div>
        {loading || authLoading ? null : (
          <p className="font-mono-tech hidden text-[12px] text-dim sm:block">
            {projects.length.toString().padStart(2, '0')} projetos
          </p>
        )}
      </div>

      {error ? (
        <p className="mb-4 rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger">
          {error}
        </p>
      ) : null}

      {loading || authLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-[292px] animate-pulse rounded-lg border border-line bg-surface"
            />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="flex flex-col items-center rounded-lg border border-line bg-surface px-6 py-16 text-center">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-md bg-raised">
            <Film className="h-5 w-5 text-faint" />
          </div>
          <h2 className="text-[14px] font-medium">Nenhum vídeo ainda</h2>
          <p className="mt-1 max-w-sm text-[13px] text-mute">
            Comece por um tema. O roteiro chega em blocos prontos para editar.
          </p>
          <Button className="mt-4" onClick={() => setCreating(true)}>
            Criar primeiro vídeo
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => {
            const thumb = thumbnailOf(project);
            return (
              <article
                key={project.id}
                className="overflow-hidden rounded-lg border border-line bg-surface"
              >
                <Link href={`/studio/${project.id}`} className="block">
                  <div className="relative aspect-[16/10] bg-[#0c0c0f]">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumb}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[12px] text-faint">
                        Sem cena
                      </div>
                    )}
                    <div className="absolute top-3 left-3">
                      <StatusBadge status={project.status} />
                    </div>
                  </div>
                </Link>
                <div className="flex flex-col gap-3 px-4 py-4">
                  <div>
                    <Link href={`/studio/${project.id}`}>
                      <h2 className="line-clamp-2 text-[15px] font-semibold tracking-[-0.02em] hover:text-white">
                        {project.title}
                      </h2>
                    </Link>
                    <p className="mt-1 font-mono-tech text-[11px] text-dim">
                      {project.niche} · {LANGUAGE_LABEL[project.language] ?? project.language} ·{' '}
                      {project.targetDurationSec}s
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[11px] text-faint">
                      {formatDate(project.updatedAt)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Duplicar ${project.title}`}
                        disabled={busyId === project.id}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-mute hover:bg-white/[0.04] hover:text-ink disabled:opacity-50"
                        onClick={() => void duplicate(project)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Excluir ${project.title}`}
                        disabled={busyId === project.id}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-mute hover:bg-danger/10 hover:text-danger disabled:opacity-50"
                        onClick={() => setPendingDelete(project)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <CreateProjectModal open={creating} onClose={() => setCreating(false)} />
      <Modal
        open={Boolean(pendingDelete)}
        title="Excluir projeto"
        description={
          pendingDelete
            ? `“${pendingDelete.title}” sai da lista. Essa ação não pode ser desfeita no estúdio local.`
            : undefined
        }
        onClose={() => setPendingDelete(null)}
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setPendingDelete(null)}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            loading={busyId === pendingDelete?.id}
            onClick={() => {
              if (pendingDelete) void remove(pendingDelete);
            }}
          >
            Excluir
          </Button>
        </div>
      </Modal>
    </AppChrome>
  );
}
