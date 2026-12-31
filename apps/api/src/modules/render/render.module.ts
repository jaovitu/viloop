import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { RenderController } from './render.controller';
import { RenderService } from './render.service';

@Module({
  imports: [ProjectsModule],
  controllers: [RenderController],
  providers: [RenderService],
  exports: [RenderService],
})
export class RenderModule {}
