'use client';

import dynamic from 'next/dynamic';
import { useMemo, type ComponentType, type RefObject } from 'react';
import type { PlayerRef } from '@remotion/player';
import type { VideoCompositionProps } from '@viloop/shared';
import {
  getCompositionDurationInFrames,
  ShortVideoComposition,
} from '@viloop/video';

const Player = dynamic(
  () => import('@remotion/player').then((mod) => mod.Player),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center text-[12px] text-dim">
        Carregando preview…
      </div>
    ),
  },
);

export function VideoPreview({
  props,
  playerRef,
}: {
  props: VideoCompositionProps;
  playerRef: RefObject<PlayerRef | null>;
}) {
  const durationInFrames = useMemo(
    () => getCompositionDurationInFrames(props.scenes, props.fps),
    [props.scenes, props.fps],
  );

  return (
    <div className="relative mx-auto aspect-[9/16] w-full max-w-[280px] overflow-hidden rounded-lg border border-white/[0.1] bg-black">
      <Player
        ref={playerRef}
        component={
          ShortVideoComposition as unknown as ComponentType<
            Record<string, unknown>
          >
        }
        inputProps={props as unknown as Record<string, unknown>}
        durationInFrames={durationInFrames}
        compositionWidth={props.width}
        compositionHeight={props.height}
        fps={props.fps}
        controls
        clickToPlay
        acknowledgeRemotionLicense
        style={{ width: '100%', height: '100%' }}
      />
    </div>
  );
}
