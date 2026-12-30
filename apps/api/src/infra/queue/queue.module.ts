import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

export const QUEUE_NAMES = {
  VOICE: 'voice-generation',
  SCENES: 'scenes-generation',
  RENDER: 'video-render',
} as const;

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get<string>('REDIS_HOST', 'localhost'),
          port: Number(configService.get<string>('REDIS_PORT', '6379')),
          lazyConnect: true,
        },
      }),
    }),
  ],
  exports: [BullModule],
})
export class QueueModule {}
