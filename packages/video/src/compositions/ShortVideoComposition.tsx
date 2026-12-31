import { AbsoluteFill, Audio, Sequence, useVideoConfig } from 'remotion';
import { DynamicCaptions } from '../components/DynamicCaptions';
import { SceneLayer } from '../components/SceneLayer';
import type { VideoCompositionProps } from '../types';

export function getSceneDurationInFrames(
  durationMs: number,
  fps: number,
): number {
  return Math.max(1, Math.round((Math.max(durationMs, 1) / 1000) * fps));
}

export function getCompositionDurationInFrames(
  scenes: VideoCompositionProps['scenes'],
  fps: number,
): number {
  if (scenes.length === 0) {
    return fps * 5;
  }

  return scenes.reduce(
    (total, scene) => total + getSceneDurationInFrames(scene.durationMs, fps),
    0,
  );
}

export const ShortVideoComposition = ({
  captionConfig,
  musicUrl,
  musicVolume,
  scenes,
}: VideoCompositionProps) => {
  const { fps } = useVideoConfig();
  let from = 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#09090b',
        color: '#fafafa',
        fontFamily: 'Geist, ui-sans-serif, system-ui, sans-serif',
      }}
    >
      {musicUrl ? <Audio src={musicUrl} volume={musicVolume} /> : null}
      {scenes.length === 0 ? (
        <AbsoluteFill
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            padding: 64,
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 48, fontWeight: 700, letterSpacing: -1 }}>
            Viloop 9:16 Preview
          </div>
        </AbsoluteFill>
      ) : (
        scenes.map((scene) => {
          const durationInFrames = getSceneDurationInFrames(scene.durationMs, fps);
          const start = from;
          from += durationInFrames;

          return (
            <Sequence
              key={scene.id}
              from={start}
              durationInFrames={durationInFrames}
            >
              <SceneLayer scene={scene} />
              <DynamicCaptions
                captionConfig={captionConfig}
                timestamps={scene.timestamps}
              />
              {scene.audioUrl ? <Audio src={scene.audioUrl} /> : null}
            </Sequence>
          );
        })
      )}
    </AbsoluteFill>
  );
};
