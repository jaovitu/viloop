import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import type { GenerateVoiceDto } from './voice.dto';
import { VoiceService } from './voice.service';

@Controller()
export class VoiceController {
  constructor(private readonly voiceService: VoiceService) {}

  @Get('voices')
  listVoices(@Query('language') language?: string) {
    return this.voiceService.listVoices(language);
  }

  @Post('projects/:id/voice/generate')
  generate(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Body() dto: GenerateVoiceDto,
  ) {
    return this.voiceService.enqueueGenerate(user.id, projectId, dto ?? {});
  }
}
