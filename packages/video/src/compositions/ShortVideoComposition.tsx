import {
  AbsoluteFill,
  Html5Audio,
  Sequence,
  useVideoConfig,
} from 'remotion';
import { DynamicCaptions } from '../components/DynamicCaptions';
import { SceneLayer } from '../components/SceneLayer';
import {
  VIDEO_DEFAULTS,
  computeSceneTimings,
  type VideoCompositionProps,
} from '../types';

function clampVolume(volume: number | undefined, fallback: number): number {
  if (typeof volume !== 'number' || !Number.isFinite(volume)) {
    return fallback;
  }
  return Math.max(0, Math.min(1, volume));
}

export const ShortVideoComposition = ({
  fps: propsFps,
  captionConfig,
  musicUrl,
  musicVolume,
  scenes,
}: VideoCompositionProps) => {
  const videoConfig = useVideoConfig();
  const activeFps = videoConfig.fps || propsFps || VIDEO_DEFAULTS.fps;

  const sceneTimings = computeSceneTimings(scenes ?? [], activeFps);
  const hasBackgroundMusic = Boolean(musicUrl && musicUrl.trim().length > 0);
  const safeMusicVolume = clampVolume(
    musicVolume,
    VIDEO_DEFAULTS.defaultMusicVolume,
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#09090b',
        color: '#fafafa',
        fontFamily:
          'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      {hasBackgroundMusic && musicUrl ? (
        <Html5Audio
          src={musicUrl}
          volume={safeMusicVolume}
          loop
          name="Trilha Sonora"
        />
      ) : null}

      {sceneTimings.length > 0 ? (
        sceneTimings.map((timing) => {
          const { scene, index, startFrame, durationInFrames, startMs, durationMs } =
            timing;
          const hasSceneAudio = Boolean(
            scene.audioUrl && scene.audioUrl.trim().length > 0,
          );

          return (
            <Sequence
              key={scene.id || `scene-${index}`}
              from={startFrame}
              durationInFrames={durationInFrames}
              name={`Cena ${index + 1} · ${scene.motionEffect}`}
            >
              <SceneLayer
                scene={scene}
                durationInFrames={durationInFrames}
              />

              {hasSceneAudio ? (
                <Html5Audio
                  src={scene.audioUrl}
                  name={`Narração Cena ${index + 1}`}
                />
              ) : null}

              <DynamicCaptions
                captionConfig={captionConfig}
                timestamps={scene.timestamps}
                sceneStartMs={startMs}
                sceneDurationMs={durationMs}
              />
            </Sequence>
          );
        })
      ) : (
        <AbsoluteFill
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            padding: 64,
            textAlign: 'center',
            background:
              'radial-gradient(circle at 50% 40%, #1e1b4b 0%, #09090b 75%)',
          }}
        >
          <div style={{ fontSize: 48, fontWeight: 700, letterSpacing: -1 }}>
            Viloop 9:16 Preview
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
