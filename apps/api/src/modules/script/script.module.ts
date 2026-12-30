import { Module } from '@nestjs/common';
import { LlmModule } from '../../infra/llm/llm.module';

@Module({
  imports: [LlmModule],
  exports: [LlmModule],
})
export class ScriptModule {}
