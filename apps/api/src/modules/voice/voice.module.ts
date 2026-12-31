import { Module } from '@nestjs/common';
import { TtsModule } from '../../infra/tts/tts.module';
import { ProjectsModule } from '../projects/projects.module';
import { VoiceController } from './voice.controller';
import { VoiceService } from './voice.service';

@Module({
  imports: [TtsModule, ProjectsModule],
  controllers: [VoiceController],
  providers: [VoiceService],
  exports: [VoiceService],
})
export class VoiceModule {}
