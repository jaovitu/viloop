import { Controller, Get, Param, Post } from '@nestjs/common';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RenderService } from './render.service';

@Controller('projects/:id')
export class RenderController {
  constructor(private readonly renderService: RenderService) {}

  @Post('render')
  render(@CurrentUser() user: AuthUser, @Param('id') projectId: string) {
    return this.renderService.enqueueRender(user.id, projectId);
  }

  @Get('jobs/:jobId')
  getJob(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Param('jobId') jobId: string,
  ) {
    return this.renderService.getJob(user.id, projectId, jobId);
  }

  @Get('download')
  download(@CurrentUser() user: AuthUser, @Param('id') projectId: string) {
    return this.renderService.getDownloadUrl(user.id, projectId);
  }
}
