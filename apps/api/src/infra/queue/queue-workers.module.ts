import { Module } from '@nestjs/common';
import { RenderModule } from '../../modules/render/render.module';
import { ScenesModule } from '../../modules/scenes/scenes.module';
import { VoiceModule } from '../../modules/voice/voice.module';
import { RenderWorker } from './render.worker';
import { ScenesWorker } from './scenes.worker';
import { VoiceWorker } from './voice.worker';

@Module({
  imports: [VoiceModule, ScenesModule, RenderModule],
  providers: [VoiceWorker, ScenesWorker, RenderWorker],
})
export class QueueWorkersModule {}
