import { AbsoluteFill } from 'remotion';
import type { VideoCompositionScene } from '../types';
import { MotionWrapper } from './MotionWrapper';

export interface SceneLayerProps {
  scene: VideoCompositionScene;
}

export const SceneLayer = ({ scene }: SceneLayerProps) => {
  return (
    <MotionWrapper motionEffect={scene.motionEffect}>
      <AbsoluteFill
        style={{
          backgroundColor: '#09090b',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      />
    </MotionWrapper>
  );
};
