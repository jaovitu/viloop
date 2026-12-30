import { Module } from '@nestjs/common';
import { ImageModule } from '../../infra/image/image.module';

@Module({
  imports: [ImageModule],
  exports: [ImageModule],
})
export class ScenesModule {}
