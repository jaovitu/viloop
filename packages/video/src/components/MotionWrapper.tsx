import type { ReactNode } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { MotionEffect } from '../types';

export interface MotionWrapperProps {
  motionEffect: MotionEffect;
  children: ReactNode;
}

export const MotionWrapper = ({
  motionEffect,
  children,
}: MotionWrapperProps) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = interpolate(
    frame,
    [0, Math.max(1, durationInFrames - 1)],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  let transform = 'scale(1)';

  switch (motionEffect) {
    case 'ZOOM_IN':
      transform = `scale(${1 + progress * 0.12})`;
      break;
    case 'ZOOM_OUT':
      transform = `scale(${1.12 - progress * 0.12})`;
      break;
    case 'ZOOM_THROUGH':
      transform = `scale(${1 + progress * 0.28})`;
      break;
    case 'PAN_LEFT':
      transform = `scale(1.14) translateX(${4 - progress * 8}%)`;
      break;
    case 'PAN_RIGHT':
      transform = `scale(1.14) translateX(${-4 + progress * 8}%)`;
      break;
    case 'STATIC':
    default:
      transform = 'scale(1)';
      break;
  }

  return (
    <AbsoluteFill data-motion-effect={motionEffect} style={{ overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          transform,
          transformOrigin: 'center center',
        }}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
