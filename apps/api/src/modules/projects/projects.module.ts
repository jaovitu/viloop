import { Module } from '@nestjs/common';
import { StorageModule } from '../../infra/storage/storage.module';

@Module({
  imports: [StorageModule],
  exports: [StorageModule],
})
export class ProjectsModule {}
