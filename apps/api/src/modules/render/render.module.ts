import { Module } from '@nestjs/common';
import { StorageModule } from '../../infra/storage/storage.module';
import { ProjectsModule } from '../projects/projects.module';
import { RenderController } from './render.controller';
import { RenderService } from './render.service';

@Module({
  imports: [StorageModule, ProjectsModule],
  controllers: [RenderController],
  providers: [RenderService],
  exports: [RenderService],
})
export class RenderModule {}
