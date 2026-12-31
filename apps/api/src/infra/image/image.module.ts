import { Global, Module } from '@nestjs/common';
import { IMAGE_GENERATOR } from '../../modules/scenes/image-generator.port';
import { MockImageAdapter } from './mock-image.adapter';

@Global()
@Module({
  providers: [
    {
      provide: IMAGE_GENERATOR,
      // Troque apenas esta linha para plugar o provedor real (ex.: FluxImageAdapter).
      useClass: MockImageAdapter,
    },
  ],
  exports: [IMAGE_GENERATOR],
})
export class ImageModule {}
