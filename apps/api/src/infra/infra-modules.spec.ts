import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { STORAGE_PROVIDER } from '../common/ports/storage-provider.port';
import { IMAGE_GENERATOR } from '../modules/scenes/image-generator.port';
import { SCRIPT_GENERATOR } from '../modules/script/script-generator.port';
import { TTS_PROVIDER } from '../modules/voice/tts-provider.port';
import { ImageModule } from './image/image.module';
import { MockImageAdapter } from './image/mock-image.adapter';
import { LlmModule } from './llm/llm.module';
import { MockScriptAdapter } from './llm/mock-script.adapter';
import { S3StorageAdapter } from './storage/s3-storage.adapter';
import { StorageModule } from './storage/storage.module';
import { MockTtsAdapter } from './tts/mock-tts.adapter';
import { TtsModule } from './tts/tts.module';

describe('Infra modules', () => {
  it('binds each port token to the current adapter via useClass', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              AWS_REGION: 'us-east-1',
              AWS_S3_BUCKET: 'viloop-media-test',
              STORAGE_DRIVER: 's3',
            }),
          ],
        }),
        StorageModule,
        LlmModule,
        TtsModule,
        ImageModule,
      ],
    }).compile();

    expect(moduleRef.get(STORAGE_PROVIDER)).toBeInstanceOf(S3StorageAdapter);
    expect(moduleRef.get(SCRIPT_GENERATOR)).toBeInstanceOf(MockScriptAdapter);
    expect(moduleRef.get(TTS_PROVIDER)).toBeInstanceOf(MockTtsAdapter);
    expect(moduleRef.get(IMAGE_GENERATOR)).toBeInstanceOf(MockImageAdapter);
  });
});
