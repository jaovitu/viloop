import { describe, expect, it } from 'vitest';
import { MockScriptAdapter } from './mock-script.adapter';

describe('MockScriptAdapter', () => {
  const adapter = new MockScriptAdapter();

  it('generates a titled script with ordered narrative blocks', async () => {
    const result = await adapter.generate({
      topic: 'Por que navios evitam o Ponto Nemo?',
      niche: 'Mistérios',
      language: 'pt-BR',
      targetDurationSec: 45,
      visualStyle: 'Documentário Sombrio',
    });

    expect(result.title).toBe('Por que navios evitam o Ponto Nemo?');
    expect(result.scenes).toHaveLength(4);
    expect(result.scenes.map((scene) => scene.label)).toEqual([
      'Gancho',
      'Contexto',
      'Tensão',
      'Fecho',
    ]);
    expect(result.scenes.map((scene) => scene.order)).toEqual([1, 2, 3, 4]);

    for (const scene of result.scenes) {
      expect(scene.narrationText.length).toBeGreaterThan(20);
      expect(scene.visualPrompt).toContain('9:16');
      expect(scene.narrationText).toContain('Ponto Nemo');
    }
  });

  it('rewrites a block using the given instruction', async () => {
    const result = await adapter.rewriteBlock({
      currentText: 'O oceano esconde um ponto isolado.',
      instruction: 'Deixe o gancho mais curto e direto.',
      context: 'Vídeo sobre o Ponto Nemo',
      language: 'pt-BR',
    });

    expect(result.narrationText).toContain('O oceano esconde um ponto isolado.');
    expect(result.narrationText).toContain('Deixe o gancho mais curto e direto.');
    expect(result.visualPrompt).toContain('9:16');
  });
});
