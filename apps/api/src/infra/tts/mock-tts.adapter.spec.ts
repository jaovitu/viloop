import { describe, expect, it } from 'vitest';
import { MockTtsAdapter } from './mock-tts.adapter';

describe('MockTtsAdapter', () => {
  const adapter = new MockTtsAdapter();

  it('lists voices and filters them by language', async () => {
    const allVoices = await adapter.listVoices();
    const ptVoices = await adapter.listVoices('pt-BR');

    expect(allVoices.length).toBeGreaterThanOrEqual(3);
    expect(ptVoices.length).toBeGreaterThan(0);
    expect(ptVoices.every((voice) => voice.language.startsWith('pt'))).toBe(true);
    expect(ptVoices[0]).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        name: expect.any(String),
        language: expect.any(String),
        tone: expect.any(String),
      }),
    );
  });

  it('synthesizes a WAV buffer with word-level timestamps', async () => {
    const text = 'Navios evitam o Ponto Nemo porque ele é o lugar mais isolado do oceano.';
    const result = await adapter.synthesize({
      text,
      voiceId: 'mock-pt-br-marina',
      language: 'pt-BR',
      speed: 1,
    });

    expect(result.mimeType).toBe('audio/wav');
    expect(result.audioBuffer.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(result.audioBuffer.subarray(8, 12).toString('ascii')).toBe('WAVE');
    expect(result.durationMs).toBeGreaterThanOrEqual(800);
    expect(result.timestamps.length).toBe(text.split(/\s+/).length);
    expect(result.timestamps[0].startMs).toBe(0);
    expect(result.timestamps.at(-1)?.endMs).toBe(result.durationMs);

    for (let i = 1; i < result.timestamps.length; i += 1) {
      expect(result.timestamps[i].startMs).toBeGreaterThanOrEqual(
        result.timestamps[i - 1].endMs,
      );
    }
  });
});
