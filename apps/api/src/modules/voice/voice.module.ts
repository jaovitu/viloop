import { Module } from '@nestjs/common';
import { TtsModule } from '../../infra/tts/tts.module';

@Module({
  imports: [TtsModule],
  exports: [TtsModule],
})
export class VoiceModule {}
