import { AbsoluteFill, Img, OffthreadVideo } from 'remotion';
import type { VideoCompositionScene } from '../types';
import { MotionWrapper } from './MotionWrapper';

export interface SceneLayerProps {
  scene: VideoCompositionScene;
}

export const SceneLayer = ({ scene }: SceneLayerProps) => {
  const mediaStyle = {
    width: '100%',
    height: '100%',
    objectFit: 'cover' as const,
  };

  return (
    <MotionWrapper motionEffect={scene.motionEffect}>
      <AbsoluteFill
        style={{
          backgroundColor: '#09090b',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {scene.mediaUrl ? (
          scene.mediaType === 'video' ? (
            <OffthreadVideo src={scene.mediaUrl} style={mediaStyle} />
          ) : (
            <Img src={scene.mediaUrl} style={mediaStyle} />
          )
        ) : null}
      </AbsoluteFill>
    </MotionWrapper>
  );
};
