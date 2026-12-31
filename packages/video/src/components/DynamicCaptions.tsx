import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { CaptionConfig, WordTimestamp } from '../types';

export interface DynamicCaptionsProps {
  captionConfig: CaptionConfig;
  timestamps: WordTimestamp[];
}

const WORDS_PER_CHUNK = 3;

function chunkTimestamps(timestamps: WordTimestamp[]): WordTimestamp[][] {
  const chunks: WordTimestamp[][] = [];
  for (let index = 0; index < timestamps.length; index += WORDS_PER_CHUNK) {
    chunks.push(timestamps.slice(index, index + WORDS_PER_CHUNK));
  }
  return chunks;
}

function presetStyles(preset: CaptionConfig['preset'], highlightColor: string) {
  switch (preset) {
    case 'minimal-clean':
      return {
        fontWeight: 500,
        letterSpacing: '-0.02em',
        textTransform: 'none' as const,
        textShadow: '0 2px 12px rgba(0,0,0,0.55)',
        inactiveColor: 'rgba(250,250,250,0.72)',
        activeColor: highlightColor,
      };
    case 'highlight-neon':
      return {
        fontWeight: 700,
        letterSpacing: '-0.03em',
        textTransform: 'uppercase' as const,
        textShadow: `0 0 18px ${highlightColor}, 0 4px 18px rgba(0,0,0,0.7)`,
        inactiveColor: '#FAFAFA',
        activeColor: highlightColor,
      };
    case 'impact-dark':
    default:
      return {
        fontWeight: 800,
        letterSpacing: '-0.04em',
        textTransform: 'uppercase' as const,
        textShadow: '0 6px 24px rgba(0,0,0,0.85), 0 0 2px #000',
        inactiveColor: '#FAFAFA',
        activeColor: highlightColor,
      };
  }
}

export const DynamicCaptions = ({
  captionConfig,
  timestamps,
}: DynamicCaptionsProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const timeMs = (frame / fps) * 1000;
  const chunks = chunkTimestamps(timestamps);
  const activeChunk =
    chunks.find((chunk) => {
      const start = chunk[0]?.startMs ?? 0;
      const end = chunk[chunk.length - 1]?.endMs ?? 0;
      return timeMs >= start && timeMs < end;
    }) ?? null;

  if (!activeChunk) {
    return (
      <AbsoluteFill
        data-caption-preset={captionConfig.preset}
        style={{ pointerEvents: 'none' }}
      />
    );
  }

  const styles = presetStyles(captionConfig.preset, captionConfig.highlightColor);

  return (
    <AbsoluteFill
      data-caption-preset={captionConfig.preset}
      style={{ pointerEvents: 'none' }}
    >
      <div
        style={{
          position: 'absolute',
          left: 64,
          right: 64,
          top: `${captionConfig.positionY}%`,
          transform: 'translateY(-50%)',
          textAlign: 'center',
          fontFamily: 'Geist, ui-sans-serif, system-ui, sans-serif',
          fontSize: captionConfig.fontSize,
          lineHeight: 1.15,
          fontWeight: styles.fontWeight,
          letterSpacing: styles.letterSpacing,
          textTransform: styles.textTransform,
          textShadow: styles.textShadow,
        }}
      >
        {activeChunk.map((item, index) => {
          const isActive = timeMs >= item.startMs && timeMs < item.endMs;
          return (
            <span
              key={`${item.word}-${item.startMs}-${index}`}
              style={{
                color: isActive ? styles.activeColor : styles.inactiveColor,
                marginRight: index === activeChunk.length - 1 ? 0 : 14,
              }}
            >
              {item.word}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
