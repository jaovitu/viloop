import {
  DEFAULT_CAPTION_CONFIG,
  VIDEO_DEFAULTS,
  type CaptionConfig,
  type VideoCompositionProps,
  type VideoCompositionScene,
  type WordTimestamp,
} from '../types';

const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function uint8ToBase64(bytes: Uint8Array): string {
  let result = '';
  const len = bytes.length;

  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < len ? bytes[i + 1] : 0;
    const b2 = i + 2 < len ? bytes[i + 2] : 0;

    result += BASE64_ALPHABET[b0 >> 2];
    result += BASE64_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)];
    result += i + 1 < len ? BASE64_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)] : '=';
    result += i + 2 < len ? BASE64_ALPHABET[b2 & 0x3f] : '=';
  }

  return result;
}

function encodeMono16BitWavDataUri(
  samples: Int16Array,
  sampleRate: number,
): string {
  const dataByteLength = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeAscii(36, 'data');
  view.setUint32(40, dataByteLength, true);

  for (let i = 0; i < samples.length; i += 1) {
    view.setInt16(44 + i * 2, samples[i], true);
  }

  return `data:audio/wav;base64,${uint8ToBase64(new Uint8Array(buffer))}`;
}

/**
 * Generates a self-contained WAV audio clip matching `durationMs` with soft
 * warm vocal-cadence pulses synced to each word's `[startMs, endMs]` window,
 * allowing offline playback & sync verification in Remotion Studio.
 */
function createMockSceneAudioDataUri(
  durationMs: number,
  timestamps: WordTimestamp[],
  rootFreqHz: number,
): string {
  const sampleRate = 8000;
  const totalSamples = Math.max(1, Math.round((durationMs / 1000) * sampleRate));
  const samples = new Int16Array(totalSamples);

  for (let i = 0; i < totalSamples; i += 1) {
    const timeSec = i / sampleRate;
    const timeMs = timeSec * 1000;

    // Subtle deep-ocean bed
    let value = Math.sin(2 * Math.PI * (rootFreqHz * 0.5) * timeSec) * 0.03;

    // Gentle pulse envelope synced with active word timestamp
    for (let w = 0; w < timestamps.length; w += 1) {
      const ts = timestamps[w];
      if (timeMs >= ts.startMs && timeMs <= ts.endMs) {
        const span = Math.max(1, ts.endMs - ts.startMs);
        const local = (timeMs - ts.startMs) / span;
        // Smooth raised-cosine envelope (zero click at edges)
        const envelope = Math.sin(Math.PI * local);
        const wordPitch = rootFreqHz * (1 + ((w % 4) - 1.5) * 0.045);
        value +=
          envelope *
          (Math.sin(2 * Math.PI * wordPitch * timeSec) * 0.14 +
            Math.sin(2 * Math.PI * wordPitch * 1.5 * timeSec) * 0.05);
        break;
      }
    }

    // Smooth fade-in / fade-out at scene boundaries
    const edgeFadeMs = 45;
    let masterGain = 1;
    if (timeMs < edgeFadeMs) {
      masterGain = timeMs / edgeFadeMs;
    } else if (durationMs - timeMs < edgeFadeMs) {
      masterGain = Math.max(0, (durationMs - timeMs) / edgeFadeMs);
    }

    const clamped = Math.max(-1, Math.min(1, value * masterGain));
    samples[i] = Math.round(clamped * 32767);
  }

  return encodeMono16BitWavDataUri(samples, sampleRate);
}

function createAmbientLoopAudioDataUri(durationMs: number): string {
  const sampleRate = 8000;
  const totalSamples = Math.max(1, Math.round((durationMs / 1000) * sampleRate));
  const samples = new Int16Array(totalSamples);

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sampleRate;
    const lfo = 0.65 + 0.35 * Math.sin(2 * Math.PI * 0.25 * t);
    const drone =
      Math.sin(2 * Math.PI * 65.41 * t) * 0.18 +
      Math.sin(2 * Math.PI * 98.0 * t) * 0.1 +
      Math.sin(2 * Math.PI * 130.81 * t) * 0.06;
    const clamped = Math.max(-1, Math.min(1, drone * lfo));
    samples[i] = Math.round(clamped * 32767);
  }

  return encodeMono16BitWavDataUri(samples, sampleRate);
}

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

function buildTimedWords(
  words: string[],
  startOffsetMs: number,
  endLimitMs: number,
): WordTimestamp[] {
  const weights = words.map((word) => Math.max(3, word.length + (/[,.?!]/.test(word) ? 3 : 0)));
  const totalWeight = weights.reduce((acc, item) => acc + item, 0);
  const availableMs = Math.max(300, endLimitMs - startOffsetMs);

  const result: WordTimestamp[] = [];
  let cursorMs = startOffsetMs;

  for (let i = 0; i < words.length; i += 1) {
    const sliceMs = Math.round((weights[i] / totalWeight) * availableMs);
    const gapMs = /[,.?!]/.test(words[i]) ? 55 : 22;
    const startMs = cursorMs;
    const endMs = Math.max(startMs + 80, startMs + sliceMs - gapMs);

    result.push({
      word: words[i],
      startMs,
      endMs,
    });

    cursorMs = startMs + sliceMs;
  }

  return result;
}

const SCENE_1_SVG = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920">
  <defs>
    <radialGradient id="abyss1" cx="50%" cy="42%" r="70%">
      <stop offset="0%" stop-color="#0f2942"/>
      <stop offset="52%" stop-color="#071324"/>
      <stop offset="100%" stop-color="#030712"/>
    </radialGradient>
    <radialGradient id="pulse1" cx="50%" cy="42%" r="35%">
      <stop offset="0%" stop-color="#ef4444" stop-opacity="0.35"/>
      <stop offset="60%" stop-color="#a855f7" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#030712" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#abyss1)"/>
  <rect width="1080" height="1920" fill="url(#pulse1)"/>
  <g stroke="#38bdf8" stroke-opacity="0.12" stroke-width="1.5">
    <line x1="0" y1="420" x2="1080" y2="420"/>
    <line x1="0" y1="810" x2="1080" y2="810"/>
    <line x1="0" y1="1200" x2="1080" y2="1200"/>
    <line x1="270" y1="0" x2="270" y2="1920"/>
    <line x1="540" y1="0" x2="540" y2="1920"/>
    <line x1="810" y1="0" x2="810" y2="1920"/>
  </g>
  <g fill="none" stroke="#38bdf8" stroke-opacity="0.24">
    <circle cx="540" cy="810" r="140" stroke-width="2"/>
    <circle cx="540" cy="810" r="280" stroke-width="2" stroke-dasharray="12 10"/>
    <circle cx="540" cy="810" r="430" stroke-width="1.5" stroke-opacity="0.16"/>
  </g>
  <circle cx="540" cy="810" r="18" fill="#ef4444"/>
  <circle cx="540" cy="810" r="44" fill="none" stroke="#ef4444" stroke-width="3" stroke-opacity="0.7"/>
  <text x="540" y="615" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="30" letter-spacing="6">PACÍFICO SUL · ZONA DE EXCLUSÃO</text>
  <text x="540" y="910" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-weight="700" font-size="40" letter-spacing="4">48°52.6′S 123°23.6′W</text>
  <text x="540" y="965" text-anchor="middle" fill="#f87171" font-family="monospace" font-size="28" letter-spacing="5">PONTO NEMO</text>
</svg>
`);

const SCENE_2_SVG = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920">
  <defs>
    <linearGradient id="ocean2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#090d1a"/>
      <stop offset="48%" stop-color="#0e2238"/>
      <stop offset="52%" stop-color="#061526"/>
      <stop offset="100%" stop-color="#020617"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#ocean2)"/>
  <circle cx="540" cy="760" r="460" fill="none" stroke="#22d3ee" stroke-opacity="0.18" stroke-width="2" stroke-dasharray="16 12"/>
  <circle cx="540" cy="760" r="310" fill="none" stroke="#a855f7" stroke-opacity="0.25" stroke-width="2"/>
  <line x1="120" y1="760" x2="960" y2="760" stroke="#38bdf8" stroke-opacity="0.35" stroke-width="2"/>
  <circle cx="540" cy="760" r="14" fill="#22d3ee"/>
  <circle cx="120" cy="760" r="9" fill="#94a3b8"/>
  <circle cx="960" cy="760" r="9" fill="#94a3b8"/>
  <text x="540" y="715" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="34" font-weight="700" letter-spacing="3">2.688 KM DE QUALQUER TERRA</text>
  <text x="540" y="490" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="26" letter-spacing="5">POLO OCEÂNICO DE INACESSIBILIDADE</text>
  <path d="M0 1050 Q 270 1020 540 1050 T 1080 1050 L 1080 1920 L 0 1920 Z" fill="#030b17" fill-opacity="0.75"/>
</svg>
`);

const SCENE_3_SVG = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920">
  <defs>
    <linearGradient id="space3" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#02030a"/>
      <stop offset="55%" stop-color="#0c1631"/>
      <stop offset="100%" stop-color="#061e33"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#space3)"/>
  <g fill="#f8fafc" fill-opacity="0.65">
    <circle cx="160" cy="210" r="2.5"/><circle cx="310" cy="140" r="1.8"/><circle cx="780" cy="190" r="2.2"/>
    <circle cx="910" cy="310" r="3"/><circle cx="220" cy="440" r="2"/><circle cx="660" cy="380" r="1.6"/>
    <circle cx="860" cy="520" r="2.4"/><circle cx="430" cy="270" r="2.1"/>
  </g>
  <path d="M -120 620 Q 540 430 1200 620" fill="none" stroke="#a855f7" stroke-opacity="0.55" stroke-width="3" stroke-dasharray="12 10"/>
  <g transform="translate(540, 520)">
    <rect x="-78" y="-14" width="52" height="28" fill="#38bdf8" fill-opacity="0.8"/>
    <rect x="26" y="-14" width="52" height="28" fill="#38bdf8" fill-opacity="0.8"/>
    <rect x="-18" y="-8" width="36" height="16" rx="4" fill="#f8fafc"/>
  </g>
  <line x1="540" y1="555" x2="540" y2="1120" stroke="#a855f7" stroke-width="3" stroke-dasharray="8 8"/>
  <text x="540" y="455" text-anchor="middle" fill="#e9d5ff" font-family="monospace" font-size="30" letter-spacing="4">ESTAÇÃO ESPACIAL (ISS) · 400 KM</text>
  <path d="M -160 1220 Q 540 1050 1240 1220 L 1240 1920 L -160 1920 Z" fill="#07223b"/>
  <circle cx="540" cy="1138" r="14" fill="#f43f5e"/>
</svg>
`);

const SCENE_4_SVG = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920">
  <defs>
    <linearGradient id="reentry4" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0%" stop-color="#090714"/>
      <stop offset="45%" stop-color="#1e1035"/>
      <stop offset="100%" stop-color="#04101f"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#reentry4)"/>
  <g stroke-linecap="round">
    <line x1="210" y1="240" x2="560" y2="790" stroke="#f97316" stroke-width="6" stroke-opacity="0.85"/>
    <line x1="210" y1="240" x2="560" y2="790" stroke="#fde047" stroke-width="2.5"/>
    <line x1="390" y1="190" x2="690" y2="660" stroke="#fb7185" stroke-width="4" stroke-opacity="0.65"/>
    <line x1="150" y1="410" x2="430" y2="850" stroke="#a855f7" stroke-width="3.5" stroke-opacity="0.6"/>
  </g>
  <circle cx="565" cy="798" r="22" fill="#fde047" fill-opacity="0.9"/>
  <circle cx="565" cy="798" r="56" fill="#f97316" fill-opacity="0.25"/>
  <text x="540" y="965" text-anchor="middle" fill="#fdba74" font-family="monospace" font-size="32" letter-spacing="4">CEMITÉRIO ESPACIAL · +260 NAVES</text>
  <path d="M0 1080 Q 360 1045 720 1085 T 1080 1075 L 1080 1920 L 0 1920 Z" fill="#030914"/>
</svg>
`);

const SCENE_5_SVG = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920">
  <defs>
    <radialGradient id="sonar5" cx="50%" cy="48%" r="65%">
      <stop offset="0%" stop-color="#1e1b4b"/>
      <stop offset="55%" stop-color="#071022"/>
      <stop offset="100%" stop-color="#02040a"/>
    </radialGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#sonar5)"/>
  <g fill="none" stroke="#a855f7" stroke-width="4">
    <path d="M 80 860 Q 190 860 250 740 T 360 980 T 470 590 T 560 1120 T 650 640 T 760 940 T 870 820 Q 940 860 1000 860" stroke="#22d3ee" stroke-opacity="0.9"/>
    <path d="M 80 860 Q 210 860 280 790 T 410 930 T 540 670 T 670 1010 T 790 800 Q 900 860 1000 860" stroke="#a855f7" stroke-opacity="0.55"/>
  </g>
  <text x="540" y="510" text-anchor="middle" fill="#67e8f9" font-family="monospace" font-size="30" letter-spacing="6">HIDROFONE NOAA · 1997</text>
  <text x="540" y="1210" text-anchor="middle" fill="#e9d5ff" font-family="monospace" font-size="38" font-weight="700" letter-spacing="6">ANOMALIA ACÚSTICA: THE BLOOP</text>
</svg>
`);

const SCENE_6_SVG = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920">
  <defs>
    <radialGradient id="void6" cx="50%" cy="38%" r="65%">
      <stop offset="0%" stop-color="#172554"/>
      <stop offset="48%" stop-color="#090d1f"/>
      <stop offset="100%" stop-color="#03050c"/>
    </radialGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#void6)"/>
  <circle cx="540" cy="640" r="110" fill="#e2e8f0" fill-opacity="0.08"/>
  <circle cx="540" cy="640" r="46" fill="#f8fafc" fill-opacity="0.18"/>
  <circle cx="540" cy="860" r="12" fill="#a855f7"/>
  <circle cx="540" cy="860" r="55" fill="none" stroke="#a855f7" stroke-opacity="0.45" stroke-width="2"/>
  <circle cx="540" cy="860" r="120" fill="none" stroke="#a855f7" stroke-opacity="0.2" stroke-width="1.5"/>
  <line x1="0" y1="860" x2="1080" y2="860" stroke="#334155" stroke-opacity="0.5" stroke-width="2"/>
  <text x="540" y="1030" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="28" letter-spacing="6">4.000 METROS DE PROFUNDIDADE</text>
</svg>
`);

function createPontoNemoScenes(): VideoCompositionScene[] {
  const rawScenes: Array<{
    id: string;
    durationMs: number;
    motionEffect: VideoCompositionScene['motionEffect'];
    mediaUrl: string;
    rootFreqHz: number;
    words: string[];
  }> = [
    {
      id: 'ponto-nemo-1-gancho',
      durationMs: 4200,
      motionEffect: 'ZOOM_IN',
      mediaUrl: SCENE_1_SVG,
      rootFreqHz: 146.83,
      words: [
        'Por',
        'que',
        'os',
        'navios',
        'evitam',
        'o',
        'Ponto',
        'Nemo',
        'no',
        'Pacífico',
        'Sul?',
      ],
    },
    {
      id: 'ponto-nemo-2-contexto',
      durationMs: 4400,
      motionEffect: 'PAN_RIGHT',
      mediaUrl: SCENE_2_SVG,
      rootFreqHz: 164.81,
      words: [
        'É',
        'o',
        'lugar',
        'mais',
        'isolado',
        'da',
        'Terra,',
        'longe',
        'de',
        'qualquer',
        'costa.',
      ],
    },
    {
      id: 'ponto-nemo-3-dimensao',
      durationMs: 4200,
      motionEffect: 'ZOOM_OUT',
      mediaUrl: SCENE_3_SVG,
      rootFreqHz: 174.61,
      words: [
        'Ali,',
        'os',
        'humanos',
        'mais',
        'próximos',
        'estão',
        'orbitando',
        'na',
        'Estação',
        'Espacial.',
      ],
    },
    {
      id: 'ponto-nemo-4-tensao',
      durationMs: 4500,
      motionEffect: 'ZOOM_THROUGH',
      mediaUrl: SCENE_4_SVG,
      rootFreqHz: 130.81,
      words: [
        'Sem',
        'rotas',
        'de',
        'resgate,',
        'a',
        'região',
        'virou',
        'um',
        'cemitério',
        'de',
        'satélites.',
      ],
    },
    {
      id: 'ponto-nemo-5-misterio',
      durationMs: 4100,
      motionEffect: 'PAN_LEFT',
      mediaUrl: SCENE_5_SVG,
      rootFreqHz: 155.56,
      words: [
        'Foi',
        'lá',
        'que',
        'captaram',
        'o',
        'Bloop,',
        'um',
        'som',
        'colossal',
        'no',
        'abismo.',
      ],
    },
    {
      id: 'ponto-nemo-6-fecho',
      durationMs: 3600,
      motionEffect: 'STATIC',
      mediaUrl: SCENE_6_SVG,
      rootFreqHz: 138.59,
      words: [
        'No',
        'Ponto',
        'Nemo,',
        'o',
        'oceano',
        'guarda',
        'segredos.',
        'Você',
        'iria?',
      ],
    },
  ];

  return rawScenes.map((item) => {
    const timestamps = buildTimedWords(item.words, 90, item.durationMs - 160);
    const audioUrl = createMockSceneAudioDataUri(
      item.durationMs,
      timestamps,
      item.rootFreqHz,
    );

    return {
      id: item.id,
      mediaUrl: item.mediaUrl,
      mediaType: 'image',
      audioUrl,
      durationMs: item.durationMs,
      motionEffect: item.motionEffect,
      timestamps,
    };
  });
}

const MOCK_SCENES = createPontoNemoScenes();
const MOCK_AMBIENT_MUSIC_URL = createAmbientLoopAudioDataUri(4000);

export const PONTO_NEMO_MOCK_PROPS: VideoCompositionProps = {
  fps: VIDEO_DEFAULTS.fps,
  width: VIDEO_DEFAULTS.width,
  height: VIDEO_DEFAULTS.height,
  captionConfig: {
    ...DEFAULT_CAPTION_CONFIG,
    preset: 'impact-dark',
    highlightColor: '#A855F7',
    fontSize: 64,
    positionY: 75,
  },
  musicUrl: MOCK_AMBIENT_MUSIC_URL,
  musicVolume: VIDEO_DEFAULTS.defaultMusicVolume,
  scenes: MOCK_SCENES,
};

export function createPontoNemoMockProps(overrides?: {
  fps?: 30 | 60;
  captionConfig?: Partial<CaptionConfig>;
}): VideoCompositionProps {
  return {
    ...PONTO_NEMO_MOCK_PROPS,
    fps: overrides?.fps ?? PONTO_NEMO_MOCK_PROPS.fps,
    captionConfig: {
      ...PONTO_NEMO_MOCK_PROPS.captionConfig,
      ...overrides?.captionConfig,
    },
  };
}
