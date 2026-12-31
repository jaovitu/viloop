import { Module } from '@nestjs/common';
import { ImageModule } from '../../infra/image/image.module';
import { ProjectsModule } from '../projects/projects.module';
import { ScenesController } from './scenes.controller';
import { ScenesService } from './scenes.service';

@Module({
  imports: [ImageModule, ProjectsModule],
  controllers: [ScenesController],
  providers: [ScenesService],
  exports: [ScenesService],
})
export class ScenesModule {}
