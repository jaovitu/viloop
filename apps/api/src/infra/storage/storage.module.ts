import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { STORAGE_PROVIDER } from '../../common/ports/storage-provider.port';
import { LocalStorageAdapter } from './local-storage.adapter';
import { MediaController } from './media.controller';
import { S3StorageAdapter } from './s3-storage.adapter';

@Global()
@Module({
  controllers: [MediaController],
  providers: [
    LocalStorageAdapter,
    S3StorageAdapter,
    {
      provide: STORAGE_PROVIDER,
      inject: [ConfigService, LocalStorageAdapter, S3StorageAdapter],
      useFactory: (
        configService: ConfigService,
        localStorage: LocalStorageAdapter,
        s3Storage: S3StorageAdapter,
      ) => {
        const driver = configService.get<string>('STORAGE_DRIVER');
        if (driver === 's3') {
          return s3Storage;
        }
        if (driver === 'local') {
          return localStorage;
        }

        const accessKeyId = configService.get<string>('AWS_ACCESS_KEY_ID');
        const secretAccessKey = configService.get<string>('AWS_SECRET_ACCESS_KEY');
        return accessKeyId && secretAccessKey ? s3Storage : localStorage;
      },
    },
  ],
  exports: [STORAGE_PROVIDER],
})
export class StorageModule {}
