import { useMemo, type CSSProperties } from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  DEFAULT_CAPTION_CONFIG,
  type CaptionConfig,
  type CaptionPreset,
  type WordTimestamp,
} from '../types';

export interface DynamicCaptionsProps {
  captionConfig: CaptionConfig;
  timestamps: WordTimestamp[];
  sceneStartMs?: number;
  sceneDurationMs?: number;
}

export interface CaptionBlock {
  index: number;
  words: WordTimestamp[];
  startMs: number;
  endMs: number;
}

const MAX_WORDS_PER_BLOCK = 3;
const MAX_THREE_WORD_CHARS = 20;
const CLAUSE_PAUSE_GAP_MS = 420;
const BLOCK_HOLD_TAIL_MS = 180;

const TERMINAL_PUNCTUATION_RE = /[.!?…]$/;
const PAUSE_PUNCTUATION_RE = /[.!?…,:;—–-]$/;

function normalizeHexColor(input: string, fallback = '#A855F7'): string {
  const trimmed = (input ?? '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = normalizeHexColor(hex);
  return {
    r: Number.parseInt(normalized.slice(1, 3), 16),
    g: Number.parseInt(normalized.slice(3, 5), 16),
    b: Number.parseInt(normalized.slice(5, 7), 16),
  };
}

function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clampedAlpha = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clampedAlpha})`;
}

function getReadableTextOnColor(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  // Relative luminance perception formula (ITU-R BT.709)
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.6 ? '#09090B' : '#FFFFFF';
}

function sanitizeTimestamps(
  timestamps: WordTimestamp[],
  sceneStartMs = 0,
  sceneDurationMs?: number,
): WordTimestamp[] {
  if (!Array.isArray(timestamps) || timestamps.length === 0) {
    return [];
  }

  const cleaned: WordTimestamp[] = [];
  for (const item of timestamps) {
    if (!item || typeof item.word !== 'string') {
      continue;
    }
    const word = item.word.trim();
    if (!word) {
      continue;
    }
    const rawStart = Number.isFinite(item.startMs) ? item.startMs : 0;
    const rawEnd = Number.isFinite(item.endMs) ? item.endMs : rawStart + 200;
    const startMs = Math.max(0, rawStart);
    const endMs = Math.max(startMs + 1, rawEnd);
    cleaned.push({ word, startMs, endMs });
  }

  cleaned.sort((a, b) => a.startMs - b.startMs);

  // Normalize global video timestamps to scene-local timestamps if detected
  if (
    cleaned.length > 0 &&
    sceneStartMs > 0 &&
    sceneDurationMs !== undefined &&
    cleaned[0].startMs >= sceneStartMs &&
    cleaned[cleaned.length - 1].endMs > sceneDurationMs + 250
  ) {
    return cleaned.map((item) => ({
      word: item.word,
      startMs: Math.max(0, item.startMs - sceneStartMs),
      endMs: Math.max(1, item.endMs - sceneStartMs),
    }));
  }

  return cleaned;
}

function partitionClauseIntoShortBlocks(
  clause: WordTimestamp[],
): WordTimestamp[][] {
  const chunks: WordTimestamp[][] = [];
  let cursor = 0;

  while (cursor < clause.length) {
    const remaining = clause.length - cursor;

    if (remaining <= MAX_WORDS_PER_BLOCK) {
      if (remaining === 3) {
        const w0 = clause[cursor];
        const w1 = clause[cursor + 1];
        const w2 = clause[cursor + 2];
        const totalChars =
          w0.word.length + w1.word.length + w2.word.length + 2;

        // If 3 words are very wide or w1 has pause punctuation, split 2 + 1?
        // No: prefer keeping 3 together so we don't leave a 1-word orphan, unless > 26 chars.
        if (totalChars > 26) {
          chunks.push([w0, w1], [w2]);
        } else {
          chunks.push([w0, w1, w2]);
        }
      } else {
        chunks.push(clause.slice(cursor));
      }
      break;
    }

    // Avoid 3 + 1 split when 4 words remain: 2 + 2 keeps every block at 2-3 words
    if (remaining === 4) {
      chunks.push(
        clause.slice(cursor, cursor + 2),
        clause.slice(cursor + 2, cursor + 4),
      );
      break;
    }

    const w0 = clause[cursor];
    const w1 = clause[cursor + 1];
    const w2 = clause[cursor + 2];

    const twoWordPunctuation = PAUSE_PUNCTUATION_RE.test(w1.word);
    const threeWordLength =
      w0.word.length + w1.word.length + w2.word.length + 2;

    const takeCount =
      twoWordPunctuation || threeWordLength > MAX_THREE_WORD_CHARS ? 2 : 3;

    chunks.push(clause.slice(cursor, cursor + takeCount));
    cursor += takeCount;
  }

  // Rebalance trailing [..., 3-word, 1-word] into [..., 2-word, 2-word]
  if (chunks.length >= 2) {
    const last = chunks[chunks.length - 1];
    const prev = chunks[chunks.length - 2];
    if (last.length === 1 && prev.length === 3) {
      const moved = prev.pop()!;
      last.unshift(moved);
    }
  }

  return chunks;
}

/**
 * Groups word timestamps into short 2-3 word caption blocks aligned with
 * natural speech pauses and punctuation.
 */
export function groupWordsIntoCaptionBlocks(
  timestamps: WordTimestamp[],
  sceneStartMs = 0,
  sceneDurationMs?: number,
): CaptionBlock[] {
  const words = sanitizeTimestamps(timestamps, sceneStartMs, sceneDurationMs);
  if (words.length === 0) {
    return [];
  }

  const clauses: WordTimestamp[][] = [];
  let currentClause: WordTimestamp[] = [];

  for (let i = 0; i < words.length; i += 1) {
    const current = words[i];
    const previous = currentClause[currentClause.length - 1];

    if (previous) {
      const silenceGapMs = current.startMs - previous.endMs;
      const endsSentence =
        TERMINAL_PUNCTUATION_RE.test(previous.word) &&
        currentClause.length >= 2;

      if (silenceGapMs > CLAUSE_PAUSE_GAP_MS || endsSentence) {
        clauses.push(currentClause);
        currentClause = [];
      }
    }

    currentClause.push(current);
  }

  if (currentClause.length > 0) {
    clauses.push(currentClause);
  }

  const blocks: CaptionBlock[] = [];
  for (const clause of clauses) {
    const partitioned = partitionClauseIntoShortBlocks(clause);
    for (const blockWords of partitioned) {
      if (blockWords.length === 0) {
        continue;
      }
      blocks.push({
        index: blocks.length,
        words: blockWords,
        startMs: blockWords[0].startMs,
        endMs: blockWords[blockWords.length - 1].endMs,
      });
    }
  }

  return blocks;
}

function findActiveBlockAndWord(
  blocks: CaptionBlock[],
  currentTimeMs: number,
): { block: CaptionBlock; activeWordIndex: number } | null {
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    const nextBlock = blocks[i + 1];
    const effectiveEndMs = nextBlock
      ? Math.min(nextBlock.startMs, block.endMs + BLOCK_HOLD_TAIL_MS)
      : block.endMs + BLOCK_HOLD_TAIL_MS;

    if (currentTimeMs >= block.startMs && currentTimeMs < effectiveEndMs) {
      let activeWordIndex = 0;

      for (let w = 0; w < block.words.length; w += 1) {
        const word = block.words[w];
        const nextWord = block.words[w + 1];

        if (currentTimeMs >= word.startMs && currentTimeMs <= word.endMs) {
          activeWordIndex = w;
          break;
        }

        // Hold highlight across brief intra-block breath gap until next word starts
        if (
          nextWord &&
          currentTimeMs > word.endMs &&
          currentTimeMs < nextWord.startMs
        ) {
          activeWordIndex = w;
          break;
        }

        if (currentTimeMs > word.endMs) {
          activeWordIndex = w;
        }
      }

      return { block, activeWordIndex };
    }
  }

  return null;
}

function getBlockContainerStyle(
  preset: CaptionPreset,
  highlightColor: string,
): CSSProperties {
  switch (preset) {
    case 'minimal-clean':
      return {
        display: 'inline-flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px 14px',
        padding: '10px 24px',
        maxWidth: 940,
      };

    case 'highlight-neon':
      return {
        display: 'inline-flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px 18px',
        padding: '16px 34px',
        maxWidth: 940,
        borderRadius: 24,
        backgroundColor: 'rgba(9, 9, 11, 0.54)',
        border: `1.5px solid ${hexToRgba(highlightColor, 0.36)}`,
        boxShadow: `0 0 38px ${hexToRgba(highlightColor, 0.2)}, 0 16px 38px rgba(0, 0, 0, 0.72)`,
      };

    case 'impact-dark':
    default:
      return {
        display: 'inline-flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px 18px',
        padding: '18px 36px',
        maxWidth: 940,
        borderRadius: 24,
        backgroundColor: 'rgba(9, 9, 11, 0.82)',
        border: '1.5px solid rgba(255, 255, 255, 0.12)',
        boxShadow: '0 20px 46px rgba(0, 0, 0, 0.68)',
      };
  }
}

function getWordStyle(params: {
  preset: CaptionPreset;
  highlightColor: string;
  fontSize: number;
  isActive: boolean;
  isSpoken: boolean;
  wordPopProgress: number;
}): CSSProperties {
  const {
    preset,
    highlightColor,
    fontSize,
    isActive,
    isSpoken,
    wordPopProgress,
  } = params;

  const baseFontFamily =
    'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  switch (preset) {
    case 'minimal-clean': {
      const scale = isActive
        ? interpolate(wordPopProgress, [0, 1], [0.96, 1.04])
        : 1;
      const activeTextColor = getReadableTextOnColor(highlightColor);

      return {
        display: 'inline-block',
        fontFamily: baseFontFamily,
        fontSize,
        fontWeight: 700,
        lineHeight: 1.2,
        letterSpacing: '-0.018em',
        textTransform: 'none',
        padding: isActive ? '4px 18px' : '4px 6px',
        borderRadius: 16,
        backgroundColor: isActive ? highlightColor : 'transparent',
        color: isActive ? activeTextColor : '#FFFFFF',
        opacity: isActive ? 1 : isSpoken ? 0.94 : 0.72,
        textShadow: isActive
          ? 'none'
          : '0 2px 16px rgba(0, 0, 0, 0.82), 0 1px 4px rgba(0, 0, 0, 0.9)',
        boxShadow: isActive
          ? `0 10px 26px ${hexToRgba(highlightColor, 0.4)}`
          : 'none',
        transform: `scale(${scale.toFixed(4)})`,
        transformOrigin: 'center center',
      };
    }

    case 'highlight-neon': {
      const scale = isActive
        ? interpolate(wordPopProgress, [0, 1], [0.95, 1.1])
        : 1;

      return {
        display: 'inline-block',
        fontFamily: baseFontFamily,
        fontSize,
        fontWeight: 800,
        lineHeight: 1.15,
        letterSpacing: '0.025em',
        textTransform: 'uppercase',
        padding: isActive ? '4px 16px' : '4px 6px',
        borderRadius: 14,
        backgroundColor: isActive
          ? hexToRgba(highlightColor, 0.2)
          : 'transparent',
        border: isActive
          ? `1.5px solid ${hexToRgba(highlightColor, 0.82)}`
          : '1.5px solid transparent',
        color: isActive ? '#FFFFFF' : '#F4F4F5',
        opacity: isActive ? 1 : isSpoken ? 0.92 : 0.65,
        textShadow: isActive
          ? `0 0 10px ${highlightColor}, 0 0 24px ${highlightColor}, 0 0 46px ${hexToRgba(highlightColor, 0.88)}, 0 3px 10px rgba(0, 0, 0, 0.95)`
          : '0 3px 14px rgba(0, 0, 0, 0.95)',
        boxShadow: isActive
          ? `0 0 22px ${hexToRgba(highlightColor, 0.42)}`
          : 'none',
        transform: `scale(${scale.toFixed(4)})`,
        transformOrigin: 'center center',
      };
    }

    case 'impact-dark':
    default: {
      const scale = isActive
        ? interpolate(wordPopProgress, [0, 1], [0.94, 1.09])
        : 1;

      return {
        display: 'inline-block',
        fontFamily: baseFontFamily,
        fontSize,
        fontWeight: 900,
        lineHeight: 1.14,
        letterSpacing: '-0.02em',
        textTransform: 'uppercase',
        padding: '2px 6px',
        color: isActive ? highlightColor : '#FAFAFA',
        opacity: isActive ? 1 : isSpoken ? 0.96 : 0.74,
        WebkitTextStroke: `${Math.max(1.5, Math.round(fontSize * 0.03))}px rgba(9, 9, 11, 0.88)`,
        paintOrder: 'stroke fill',
        textShadow: isActive
          ? `0 4px 16px rgba(0, 0, 0, 0.92), 0 0 24px ${hexToRgba(highlightColor, 0.46)}`
          : '0 4px 14px rgba(0, 0, 0, 0.9)',
        transform: `scale(${scale.toFixed(4)})`,
        transformOrigin: 'center center',
      };
    }
  }
}

export const DynamicCaptions = ({
  captionConfig,
  timestamps,
  sceneStartMs = 0,
  sceneDurationMs,
}: DynamicCaptionsProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const preset = captionConfig?.preset ?? DEFAULT_CAPTION_CONFIG.preset;
  const highlightColor = normalizeHexColor(
    captionConfig?.highlightColor ?? DEFAULT_CAPTION_CONFIG.highlightColor,
  );
  const fontSize = Math.max(
    24,
    Math.min(
      140,
      Number.isFinite(captionConfig?.fontSize)
        ? captionConfig.fontSize
        : DEFAULT_CAPTION_CONFIG.fontSize,
    ),
  );
  const positionY = Math.max(
    8,
    Math.min(
      92,
      Number.isFinite(captionConfig?.positionY)
        ? captionConfig.positionY
        : DEFAULT_CAPTION_CONFIG.positionY,
    ),
  );

  const blocks = useMemo(
    () =>
      groupWordsIntoCaptionBlocks(timestamps, sceneStartMs, sceneDurationMs),
    [timestamps, sceneStartMs, sceneDurationMs],
  );

  const currentTimeMs = (frame / fps) * 1000;
  const activeMatch = findActiveBlockAndWord(blocks, currentTimeMs);

  if (!activeMatch) {
    return (
      <AbsoluteFill
        data-caption-preset={preset}
        style={{ pointerEvents: 'none' }}
      />
    );
  }

  const { block, activeWordIndex } = activeMatch;
  const blockStartFrame = Math.round((block.startMs / 1000) * fps);
  const blockEntrance = spring({
    frame: Math.max(0, frame - blockStartFrame),
    fps,
    config: {
      damping: 16,
      stiffness: 240,
      mass: 0.65,
    },
  });

  const blockScale = interpolate(blockEntrance, [0, 1], [0.92, 1]);
  const blockOpacity = interpolate(blockEntrance, [0, 0.45], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const blockTranslateY = interpolate(blockEntrance, [0, 1], [14, 0]);

  const activeWord = block.words[activeWordIndex];
  const activeWordStartFrame = Math.round((activeWord.startMs / 1000) * fps);
  const wordPopProgress = spring({
    frame: Math.max(0, frame - activeWordStartFrame),
    fps,
    config: {
      damping: 14,
      stiffness: 290,
      mass: 0.5,
    },
  });

  return (
    <AbsoluteFill
      data-caption-preset={preset}
      data-caption-block-index={block.index}
      style={{ pointerEvents: 'none' }}
    >
      <div
        style={{
          position: 'absolute',
          top: `${positionY}%`,
          left: 0,
          right: 0,
          paddingLeft: 56,
          paddingRight: 56,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          textAlign: 'center',
          transform: `translate3d(0, calc(-50% + ${blockTranslateY.toFixed(2)}px), 0) scale(${blockScale.toFixed(4)})`,
          opacity: blockOpacity,
          willChange: 'transform, opacity',
        }}
      >
        <div style={getBlockContainerStyle(preset, highlightColor)}>
          {block.words.map((wordItem, wordIdx) => {
            const isActive = wordIdx === activeWordIndex;
            const isSpoken = wordIdx < activeWordIndex;

            return (
              <span
                key={`${block.index}-${wordIdx}-${wordItem.startMs}`}
                data-caption-word-active={isActive ? 'true' : 'false'}
                style={getWordStyle({
                  preset,
                  highlightColor,
                  fontSize,
                  isActive,
                  isSpoken,
                  wordPopProgress: isActive ? wordPopProgress : 0,
                })}
              >
                {wordItem.word}
              </span>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
