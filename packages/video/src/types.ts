import {
  DEFAULT_CAPTION_CONFIG,
  VIDEO_DEFAULTS,
  type CaptionConfig,
  type CaptionPreset,
  type MotionEffect,
  type VideoCompositionProps,
  type VideoCompositionScene,
  type WordTimestamp,
} from '@viloop/shared';

export {
  DEFAULT_CAPTION_CONFIG,
  VIDEO_DEFAULTS,
  type CaptionConfig,
  type CaptionPreset,
  type MotionEffect,
  type VideoCompositionProps,
  type VideoCompositionScene,
  type WordTimestamp,
};

export const SHORT_VIDEO_COMPOSITION_ID = 'ShortVideo';

export const DEFAULT_VIDEO_COMPOSITION_PROPS: VideoCompositionProps = {
  fps: VIDEO_DEFAULTS.fps,
  width: VIDEO_DEFAULTS.width,
  height: VIDEO_DEFAULTS.height,
  captionConfig: DEFAULT_CAPTION_CONFIG,
  musicVolume: VIDEO_DEFAULTS.defaultMusicVolume,
  scenes: [],
};
