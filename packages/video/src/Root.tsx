import type { ComponentType } from 'react';
import { Composition } from 'remotion';
import { ShortVideoComposition } from './compositions/ShortVideoComposition';
import {
  DEFAULT_VIDEO_COMPOSITION_PROPS,
  SHORT_VIDEO_COMPOSITION_ID,
  VIDEO_DEFAULTS,
} from './types';

export const RemotionRoot = () => {
  return (
    <Composition
      id={SHORT_VIDEO_COMPOSITION_ID}
      component={
        ShortVideoComposition as unknown as ComponentType<
          Record<string, unknown>
        >
      }
      durationInFrames={VIDEO_DEFAULTS.fps * 5}
      fps={VIDEO_DEFAULTS.fps}
      width={VIDEO_DEFAULTS.width}
      height={VIDEO_DEFAULTS.height}
      defaultProps={
        DEFAULT_VIDEO_COMPOSITION_PROPS as unknown as Record<string, unknown>
      }
    />
  );
};
