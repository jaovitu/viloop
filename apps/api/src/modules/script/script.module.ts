import { Module } from '@nestjs/common';
import { LlmModule } from '../../infra/llm/llm.module';
import { ProjectsModule } from '../projects/projects.module';
import { ScriptController } from './script.controller';
import { ScriptService } from './script.service';

@Module({
  imports: [LlmModule, ProjectsModule],
  controllers: [ScriptController],
  providers: [ScriptService],
  exports: [ScriptService],
})
export class ScriptModule {}
