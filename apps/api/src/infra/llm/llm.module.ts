import { Global, Module } from '@nestjs/common';
import { SCRIPT_GENERATOR } from '../../modules/script/script-generator.port';
import { MockScriptAdapter } from './mock-script.adapter';

@Global()
@Module({
  providers: [
    {
      provide: SCRIPT_GENERATOR,
      // Troque apenas esta linha para plugar o provedor real (ex.: OpenAiScriptAdapter).
      useClass: MockScriptAdapter,
    },
  ],
  exports: [SCRIPT_GENERATOR],
})
export class LlmModule {}
