import { AbsoluteFill } from 'remotion';
import type { CaptionConfig, WordTimestamp } from '../types';

export interface DynamicCaptionsProps {
  captionConfig: CaptionConfig;
  timestamps: WordTimestamp[];
}

export const DynamicCaptions = ({ captionConfig }: DynamicCaptionsProps) => {
  return (
    <AbsoluteFill
      data-caption-preset={captionConfig.preset}
      style={{ pointerEvents: 'none' }}
    />
  );
};
