import { Body, Controller, Param, Patch, Post } from '@nestjs/common';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import type { RewriteSceneDto, UpdateSceneDto } from './script.dto';
import { ScriptService } from './script.service';

@Controller('projects/:id')
export class ScriptController {
  constructor(private readonly scriptService: ScriptService) {}

  @Post('script/generate')
  generate(@CurrentUser() user: AuthUser, @Param('id') projectId: string) {
    return this.scriptService.generate(user.id, projectId);
  }

  @Patch('scenes/:sceneId')
  updateScene(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Param('sceneId') sceneId: string,
    @Body() dto: UpdateSceneDto,
  ) {
    return this.scriptService.updateScene(user.id, projectId, sceneId, dto);
  }

  @Post('scenes/:sceneId/rewrite')
  rewriteScene(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Param('sceneId') sceneId: string,
    @Body() dto: RewriteSceneDto,
  ) {
    return this.scriptService.rewriteScene(user.id, projectId, sceneId, dto);
  }
}
