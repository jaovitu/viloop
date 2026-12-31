import type { CSSProperties } from 'react';
import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { VideoCompositionScene } from '../types';
import { MotionWrapper } from './MotionWrapper';

export interface SceneLayerProps {
  scene: VideoCompositionScene;
  durationInFrames?: number;
}

const MEDIA_FILL_STYLE: CSSProperties = {
  width: '100%',
  height: '100%',
  objectFit: 'cover',
};

export const SceneLayer = ({ scene, durationInFrames }: SceneLayerProps) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames: sequenceDuration } = useVideoConfig();
  const totalFrames = Math.max(1, durationInFrames ?? sequenceDuration);

  // Quick ~120ms optical fade-in at scene start to soften hard cuts at 30/60fps
  const fadeFrames = Math.min(
    Math.max(2, Math.round(fps * 0.12)),
    Math.max(2, Math.floor(totalFrames / 4)),
  );
  const entranceOpacity = interpolate(frame, [0, fadeFrames], [0.82, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const hasMedia = Boolean(scene.mediaUrl && scene.mediaUrl.trim().length > 0);

  return (
    <AbsoluteFill style={{ backgroundColor: '#09090b', opacity: entranceOpacity }}>
      <MotionWrapper
        motionEffect={scene.motionEffect}
        durationInFrames={totalFrames}
      >
        <AbsoluteFill
          style={{
            backgroundColor: '#09090b',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {hasMedia ? (
            scene.mediaType === 'video' ? (
              <OffthreadVideo
                src={scene.mediaUrl}
                muted
                style={MEDIA_FILL_STYLE}
              />
            ) : (
              <Img src={scene.mediaUrl} style={MEDIA_FILL_STYLE} />
            )
          ) : (
            <AbsoluteFill
              style={{
                background:
                  'radial-gradient(circle at 50% 35%, #1e1b4b 0%, #09090b 72%)',
              }}
            />
          )}
        </AbsoluteFill>
      </MotionWrapper>

      {/* Subtle 9:16 editorial vignette to anchor dynamic captions legibility */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background:
            'linear-gradient(180deg, rgba(9,9,11,0.34) 0%, rgba(9,9,11,0.0) 24%, rgba(9,9,11,0.06) 58%, rgba(9,9,11,0.68) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};
