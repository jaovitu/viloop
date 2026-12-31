import type { VideoCompositionProps } from '@viloop/shared';

export const VIDEO_RENDERER = Symbol('VIDEO_RENDERER');

export interface IVideoRenderer {
  render(params: {
    composition: VideoCompositionProps;
    outputPath: string;
    onProgress?: (progress: number) => Promise<void> | void;
  }): Promise<void>;
}
