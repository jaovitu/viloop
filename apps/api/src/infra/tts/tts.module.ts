import { Global, Module } from '@nestjs/common';
import { TTS_PROVIDER } from '../../modules/voice/tts-provider.port';
import { MockTtsAdapter } from './mock-tts.adapter';

@Global()
@Module({
  providers: [
    {
      provide: TTS_PROVIDER,
      // Troque apenas esta linha para plugar o provedor real (ex.: ElevenLabsTtsAdapter).
      useClass: MockTtsAdapter,
    },
  ],
  exports: [TTS_PROVIDER],
})
export class TtsModule {}
