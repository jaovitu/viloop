import type { ReactNode } from 'react';
import { AbsoluteFill } from 'remotion';
import type { MotionEffect } from '../types';

export interface MotionWrapperProps {
  motionEffect: MotionEffect;
  children: ReactNode;
}

export const MotionWrapper = ({
  motionEffect,
  children,
}: MotionWrapperProps) => {
  return (
    <AbsoluteFill data-motion-effect={motionEffect}>{children}</AbsoluteFill>
  );
};
