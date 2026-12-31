import { Global, Module } from '@nestjs/common';
import { VIDEO_RENDERER } from '../../common/ports/video-renderer.port';
import { RemotionRendererAdapter } from './remotion-renderer.adapter';

@Global()
@Module({
  providers: [
    {
      provide: VIDEO_RENDERER,
      useClass: RemotionRendererAdapter,
    },
  ],
  exports: [VIDEO_RENDERER],
})
export class VideoModule {}
