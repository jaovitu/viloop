import type { ComponentType } from 'react';
import {
  Composition,
  Folder,
  type CalculateMetadataFunction,
} from 'remotion';
import { ShortVideoComposition } from './compositions/ShortVideoComposition';
import {
  PONTO_NEMO_MOCK_PROPS,
  createPontoNemoMockProps,
} from './mocks/pontoNemoMock';
import {
  SHORT_VIDEO_COMPOSITION_ID,
  VIDEO_DEFAULTS,
  calculateTotalDurationInFrames,
  type VideoCompositionProps,
} from './types';

type LooseCompositionProps = Record<string, unknown>;

const ShortVideoComponent =
  ShortVideoComposition as unknown as ComponentType<LooseCompositionProps>;

export const calculateShortVideoMetadata: CalculateMetadataFunction<
  LooseCompositionProps
> = ({ props }) => {
  const typedProps = props as unknown as VideoCompositionProps;
  const fps =
    typedProps.fps === 60 || typedProps.fps === 30
      ? typedProps.fps
      : VIDEO_DEFAULTS.fps;
  const width = typedProps.width ?? VIDEO_DEFAULTS.width;
  const height = typedProps.height ?? VIDEO_DEFAULTS.height;
  const durationInFrames = calculateTotalDurationInFrames(
    typedProps.scenes ?? [],
    fps,
  );

  return {
    fps,
    width,
    height,
    durationInFrames,
  };
};

const PONTO_NEMO_60FPS_PROPS = createPontoNemoMockProps({ fps: 60 });
const PONTO_NEMO_MINIMAL_CLEAN_PROPS = createPontoNemoMockProps({
  captionConfig: {
    preset: 'minimal-clean',
    highlightColor: '#FACC15',
    fontSize: 60,
    positionY: 76,
  },
});
const PONTO_NEMO_HIGHLIGHT_NEON_PROPS = createPontoNemoMockProps({
  captionConfig: {
    preset: 'highlight-neon',
    highlightColor: '#22D3EE',
    fontSize: 62,
    positionY: 75,
  },
});

export const RemotionRoot = () => {
  const defaultDuration30 = calculateTotalDurationInFrames(
    PONTO_NEMO_MOCK_PROPS.scenes,
    30,
  );
  const defaultDuration60 = calculateTotalDurationInFrames(
    PONTO_NEMO_60FPS_PROPS.scenes,
    60,
  );

  return (
    <>
      <Composition
        id={SHORT_VIDEO_COMPOSITION_ID}
        component={ShortVideoComponent}
        durationInFrames={defaultDuration30}
        fps={PONTO_NEMO_MOCK_PROPS.fps}
        width={PONTO_NEMO_MOCK_PROPS.width}
        height={PONTO_NEMO_MOCK_PROPS.height}
        calculateMetadata={calculateShortVideoMetadata}
        defaultProps={
          PONTO_NEMO_MOCK_PROPS as unknown as LooseCompositionProps
        }
      />

      <Folder name="Presets-e-60fps">
        <Composition
          id={`${SHORT_VIDEO_COMPOSITION_ID}-60fps`}
          component={ShortVideoComponent}
          durationInFrames={defaultDuration60}
          fps={60}
          width={PONTO_NEMO_60FPS_PROPS.width}
          height={PONTO_NEMO_60FPS_PROPS.height}
          calculateMetadata={calculateShortVideoMetadata}
          defaultProps={
            PONTO_NEMO_60FPS_PROPS as unknown as LooseCompositionProps
          }
        />

        <Composition
          id={`${SHORT_VIDEO_COMPOSITION_ID}-MinimalClean`}
          component={ShortVideoComponent}
          durationInFrames={defaultDuration30}
          fps={30}
          width={PONTO_NEMO_MINIMAL_CLEAN_PROPS.width}
          height={PONTO_NEMO_MINIMAL_CLEAN_PROPS.height}
          calculateMetadata={calculateShortVideoMetadata}
          defaultProps={
            PONTO_NEMO_MINIMAL_CLEAN_PROPS as unknown as LooseCompositionProps
          }
        />

        <Composition
          id={`${SHORT_VIDEO_COMPOSITION_ID}-HighlightNeon`}
          component={ShortVideoComponent}
          durationInFrames={defaultDuration30}
          fps={30}
          width={PONTO_NEMO_HIGHLIGHT_NEON_PROPS.width}
          height={PONTO_NEMO_HIGHLIGHT_NEON_PROPS.height}
          calculateMetadata={calculateShortVideoMetadata}
          defaultProps={
            PONTO_NEMO_HIGHLIGHT_NEON_PROPS as unknown as LooseCompositionProps
          }
        />
      </Folder>
    </>
  );
};
