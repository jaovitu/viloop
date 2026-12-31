import type { CSSProperties, ReactNode } from 'react';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { MotionEffect } from '../types';

export interface MotionWrapperProps {
  motionEffect: MotionEffect;
  durationInFrames?: number;
  children: ReactNode;
}

interface MotionTransform {
  scale: number;
  translateXPercent: number;
  translateYPercent: number;
}

function computeMotionTransform(
  motionEffect: MotionEffect,
  frame: number,
  totalFrames: number,
): MotionTransform {
  const endFrame = Math.max(1, totalFrames - 1);
  const progress = interpolate(frame, [0, endFrame], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  switch (motionEffect) {
    case 'ZOOM_IN': {
      const eased = Easing.inOut(Easing.sin)(progress);
      return {
        scale: interpolate(eased, [0, 1], [1.0, 1.14]),
        translateXPercent: 0,
        translateYPercent: interpolate(eased, [0, 1], [0, -0.8]),
      };
    }

    case 'ZOOM_OUT': {
      const eased = Easing.inOut(Easing.sin)(progress);
      return {
        scale: interpolate(eased, [0, 1], [1.14, 1.0]),
        translateXPercent: 0,
        translateYPercent: interpolate(eased, [0, 1], [-0.8, 0]),
      };
    }

    case 'ZOOM_THROUGH': {
      // Three-stage cinematic zoom-through:
      // 1) Fast punch-in settle from previous cut (1.24 -> 1.04)
      // 2) Steady forward glide across the narration body (1.04 -> 1.10)
      // 3) Accelerating rush-through into the next cut (1.10 -> 1.36)
      const enterLimit = 0.16;
      const exitStart = 0.84;

      let scale = 1.04;
      if (progress < enterLimit) {
        const localProgress = progress / enterLimit;
        const eased = Easing.out(Easing.cubic)(localProgress);
        scale = interpolate(eased, [0, 1], [1.24, 1.04]);
      } else if (progress <= exitStart) {
        const localProgress =
          (progress - enterLimit) / (exitStart - enterLimit);
        scale = interpolate(localProgress, [0, 1], [1.04, 1.1]);
      } else {
        const localProgress = (progress - exitStart) / (1 - exitStart);
        const eased = Easing.in(Easing.cubic)(localProgress);
        scale = interpolate(eased, [0, 1], [1.1, 1.36]);
      }

      return {
        scale,
        translateXPercent: 0,
        translateYPercent: 0,
      };
    }

    case 'PAN_LEFT': {
      // Scale 1.12 provides ±6% safe horizontal bleed; ±4.5% pan never exposes borders.
      const eased = Easing.inOut(Easing.sin)(progress);
      return {
        scale: 1.12,
        translateXPercent: interpolate(eased, [0, 1], [4.5, -4.5]),
        translateYPercent: 0,
      };
    }

    case 'PAN_RIGHT': {
      const eased = Easing.inOut(Easing.sin)(progress);
      return {
        scale: 1.12,
        translateXPercent: interpolate(eased, [0, 1], [-4.5, 4.5]),
        translateYPercent: 0,
      };
    }

    case 'STATIC':
    default: {
      return {
        scale: 1,
        translateXPercent: 0,
        translateYPercent: 0,
      };
    }
  }
}

export const MotionWrapper = ({
  motionEffect,
  durationInFrames,
  children,
}: MotionWrapperProps) => {
  const frame = useCurrentFrame();
  const videoConfig = useVideoConfig();
  const totalFrames = Math.max(
    1,
    durationInFrames ?? videoConfig.durationInFrames,
  );

  const { scale, translateXPercent, translateYPercent } =
    computeMotionTransform(motionEffect, frame, totalFrames);

  const animatedStyle: CSSProperties = {
    transform: `translate3d(${translateXPercent.toFixed(3)}%, ${translateYPercent.toFixed(3)}%, 0) scale(${scale.toFixed(4)})`,
    transformOrigin: 'center center',
    willChange: 'transform',
  };

  return (
    <AbsoluteFill
      data-motion-effect={motionEffect}
      style={{ overflow: 'hidden' }}
    >
      <AbsoluteFill style={animatedStyle}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
