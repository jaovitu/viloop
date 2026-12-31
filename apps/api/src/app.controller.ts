import { Controller, Get } from '@nestjs/common';
import { VIDEO_DEFAULTS } from '@viloop/shared';
import { Public } from './common/auth/public.decorator';

@Controller()
export class AppController {
  @Public()
  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      service: '@viloop/api',
      videoDefaults: VIDEO_DEFAULTS,
    };
  }
}
