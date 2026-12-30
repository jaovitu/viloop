import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { PrismaModule } from './infra/database/prisma.module';
import { ImageModule } from './infra/image/image.module';
import { LlmModule } from './infra/llm/llm.module';
import { QueueModule } from './infra/queue/queue.module';
import { StorageModule } from './infra/storage/storage.module';
import { TtsModule } from './infra/tts/tts.module';
import { AuthModule } from './modules/auth/auth.module';
import { CreditsModule } from './modules/credits/credits.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { RenderModule } from './modules/render/render.module';
import { ScenesModule } from './modules/scenes/scenes.module';
import { ScriptModule } from './modules/script/script.module';
import { VoiceModule } from './modules/voice/voice.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    PrismaModule,
    QueueModule,
    StorageModule,
    LlmModule,
    TtsModule,
    ImageModule,
    AuthModule,
    ProjectsModule,
    ScriptModule,
    VoiceModule,
    ScenesModule,
    RenderModule,
    CreditsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
