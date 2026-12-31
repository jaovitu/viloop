'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Field, TextArea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { DURATION_OPTIONS, LANGUAGE_LABEL, NICHES, VISUAL_STYLES } from '@/lib/labels';

export function CreateProjectModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [topic, setTopic] = useState('Por que navios evitam o Ponto Nemo?');
  const [niche, setNiche] = useState<string>(NICHES[1]);
  const [language, setLanguage] = useState('pt-BR');
  const [duration, setDuration] = useState('45');
  const [visualStyle, setVisualStyle] = useState<string>(VISUAL_STYLES[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    if (!topic.trim()) {
      setError('Descreva o tema do vídeo.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const project = await api.createProject({
        topic: topic.trim(),
        niche,
        language,
        targetDurationSec: Number(duration),
        visualStyle,
      });
      const generated = await api.generateScript(project.id);
      await refreshUser();
      onClose();
      router.push(`/studio/${generated.id}`);
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : 'Não foi possível criar o projeto.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo vídeo"
      description="Defina o nicho, o tom e a duração. O roteiro nasce em blocos."
    >
      <div className="flex flex-col gap-4">
        <Field label="Tema / prompt">
          <TextArea
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            rows={3}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nicho / tom">
            <Select
              ariaLabel="Nicho"
              value={niche}
              onChange={setNiche}
              options={NICHES.map((item) => ({ value: item, label: item }))}
            />
          </Field>
          <Field label="Idioma">
            <Select
              ariaLabel="Idioma"
              value={language}
              onChange={setLanguage}
              options={Object.entries(LANGUAGE_LABEL).map(([value, label]) => ({
                value,
                label,
              }))}
            />
          </Field>
          <Field label="Duração alvo">
            <Select
              ariaLabel="Duração"
              value={duration}
              onChange={setDuration}
              options={DURATION_OPTIONS.map((seconds) => ({
                value: String(seconds),
                label: `${seconds}s`,
              }))}
            />
          </Field>
          <Field label="Estilo visual">
            <Select
              ariaLabel="Estilo visual"
              value={visualStyle}
              onChange={setVisualStyle}
              options={VISUAL_STYLES.map((item) => ({ value: item, label: item }))}
            />
          </Field>
        </div>
        {error ? <p className="text-[13px] text-danger">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button loading={loading} onClick={() => void create()}>
            Gerar roteiro
          </Button>
        </div>
      </div>
    </Modal>
  );
}
