import { Injectable } from '@nestjs/common';
import type {
  ITtsProvider,
  TtsOutput,
  VoiceOption,
  WordTimestamp,
} from '../../modules/voice/tts-provider.port';

const SAMPLE_RATE = 24_000;
const CHANNELS = 1;
const BITS_PER_SAMPLE = 16;
const BASE_MS_PER_WORD = 320;
const MIN_DURATION_MS = 800;

const MOCK_VOICES: VoiceOption[] = [
  {
    id: 'mock-pt-br-marina',
    name: 'Marina',
    language: 'pt-BR',
    tone: 'documentário',
    previewUrl: 'https://cdn.viloop.local/voices/mock-pt-br-marina.mp3',
  },
  {
    id: 'mock-pt-br-rafael',
    name: 'Rafael',
    language: 'pt-BR',
    tone: 'grave',
    previewUrl: 'https://cdn.viloop.local/voices/mock-pt-br-rafael.mp3',
  },
  {
    id: 'mock-en-us-alex',
    name: 'Alex',
    language: 'en-US',
    tone: 'documentary',
    previewUrl: 'https://cdn.viloop.local/voices/mock-en-us-alex.mp3',
  },
  {
    id: 'mock-es-lucia',
    name: 'Lucía',
    language: 'es-ES',
    tone: 'documental',
    previewUrl: 'https://cdn.viloop.local/voices/mock-es-lucia.mp3',
  },
];

@Injectable()
export class MockTtsAdapter implements ITtsProvider {
  async listVoices(language?: string): Promise<VoiceOption[]> {
    if (!language) {
      return [...MOCK_VOICES];
    }

    const normalized = language.toLowerCase();
    return MOCK_VOICES.filter((voice) =>
      voice.language.toLowerCase().startsWith(normalized.slice(0, 2)),
    );
  }

  async synthesize(params: {
    text: string;
    voiceId: string;
    language: string;
    speed?: number;
  }): Promise<TtsOutput> {
    const speed = params.speed && params.speed > 0 ? params.speed : 1;
    const words = this.tokenize(params.text);
    const msPerWord = Math.max(120, Math.round(BASE_MS_PER_WORD / speed));
    const durationMs = Math.max(MIN_DURATION_MS, words.length * msPerWord);
    const timestamps = this.buildTimestamps(words, durationMs);
    const audioBuffer = this.buildWavBuffer(durationMs, params.text, params.voiceId);

    return {
      audioBuffer,
      mimeType: 'audio/wav',
      durationMs,
      timestamps,
    };
  }

  private tokenize(text: string): string[] {
    return text
      .trim()
      .split(/\s+/)
      .map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
      .filter(Boolean);
  }

  private buildTimestamps(words: string[], durationMs: number): WordTimestamp[] {
    if (words.length === 0) {
      return [];
    }

    const slot = durationMs / words.length;

    return words.map((word, index) => {
      const startMs = Math.round(index * slot);
      const endMs = Math.round(index === words.length - 1 ? durationMs : (index + 1) * slot);
      return { word, startMs, endMs };
    });
  }

  private buildWavBuffer(durationMs: number, text: string, voiceId: string): Buffer {
    const sampleCount = Math.max(1, Math.round((durationMs / 1000) * SAMPLE_RATE));
    const dataSize = sampleCount * CHANNELS * (BITS_PER_SAMPLE / 8);
    const buffer = Buffer.alloc(44 + dataSize);
    const frequency = 180 + (this.hash(`${voiceId}:${text}`) % 80);

    buffer.write('RIFF', 0);
    buffer.writeUInt32LE(36 + dataSize, 4);
    buffer.write('WAVE', 8);
    buffer.write('fmt ', 12);
    buffer.writeUInt32LE(16, 16);
    buffer.writeUInt16LE(1, 20);
    buffer.writeUInt16LE(CHANNELS, 22);
    buffer.writeUInt32LE(SAMPLE_RATE, 24);
    buffer.writeUInt32LE(SAMPLE_RATE * CHANNELS * (BITS_PER_SAMPLE / 8), 28);
    buffer.writeUInt16LE(CHANNELS * (BITS_PER_SAMPLE / 8), 32);
    buffer.writeUInt16LE(BITS_PER_SAMPLE, 34);
    buffer.write('data', 36);
    buffer.writeUInt32LE(dataSize, 40);

    for (let i = 0; i < sampleCount; i += 1) {
      const t = i / SAMPLE_RATE;
      const envelope = Math.min(1, i / 400) * Math.min(1, (sampleCount - i) / 400);
      const sample = Math.round(Math.sin(2 * Math.PI * frequency * t) * 0.18 * envelope * 32767);
      buffer.writeInt16LE(sample, 44 + i * 2);
    }

    return buffer;
  }

  private hash(value: string): number {
    let hash = 0;
    for (let i = 0; i < value.length; i += 1) {
      hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
    }
    return hash;
  }
}
