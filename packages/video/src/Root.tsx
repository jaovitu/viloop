import type { ComponentType } from 'react';
import { Composition } from 'remotion';
import {
  getCompositionDurationInFrames,
  ShortVideoComposition,
} from './compositions/ShortVideoComposition';
import {
  DEFAULT_VIDEO_COMPOSITION_PROPS,
  SHORT_VIDEO_COMPOSITION_ID,
  VIDEO_DEFAULTS,
} from './types';
import type { VideoCompositionProps } from './types';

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
      calculateMetadata={({ props }) => {
        const compositionProps = props as unknown as VideoCompositionProps;
        return {
          durationInFrames: getCompositionDurationInFrames(
            compositionProps.scenes ?? [],
            compositionProps.fps ?? VIDEO_DEFAULTS.fps,
          ),
          fps: compositionProps.fps ?? VIDEO_DEFAULTS.fps,
          width: VIDEO_DEFAULTS.width,
          height: VIDEO_DEFAULTS.height,
        };
      }}
    />
  );
};
