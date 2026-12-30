import { Global, Module } from '@nestjs/common';
import { STORAGE_PROVIDER } from '../../common/ports/storage-provider.port';
import { S3StorageAdapter } from './s3-storage.adapter';

@Global()
@Module({
  providers: [
    {
      provide: STORAGE_PROVIDER,
      // Troque apenas esta linha para plugar outro storage (ex.: GcsStorageAdapter).
      useClass: S3StorageAdapter,
    },
  ],
  exports: [STORAGE_PROVIDER],
})
export class StorageModule {}
