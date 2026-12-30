import { Controller, Get } from '@nestjs/common';
import { VIDEO_DEFAULTS } from '@viloop/shared';

@Controller()
export class AppController {
  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      service: '@viloop/api',
      videoDefaults: VIDEO_DEFAULTS,
    };
  }
}
