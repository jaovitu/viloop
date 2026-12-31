import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JOB_QUEUE } from '../../common/ports/job-queue.port';
import { BullmqJobQueueAdapter } from './bullmq-job-queue.adapter';
import { QUEUE_NAMES } from './queue.constants';

export { QUEUE_NAMES };

@Global()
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
    BullModule.registerQueue(
      { name: QUEUE_NAMES.VOICE },
      { name: QUEUE_NAMES.SCENES },
      { name: QUEUE_NAMES.RENDER },
    ),
  ],
  providers: [
    {
      provide: JOB_QUEUE,
      useClass: BullmqJobQueueAdapter,
    },
  ],
  exports: [BullModule, JOB_QUEUE],
})
export class QueueModule {}
