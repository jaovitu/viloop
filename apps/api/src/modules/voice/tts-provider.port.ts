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
