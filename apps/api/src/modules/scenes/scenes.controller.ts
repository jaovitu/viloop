import {
  Body,
  Controller,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import type { GenerateScenesDto } from './scenes.dto';
import { ScenesService } from './scenes.service';

@Controller('projects/:id/scenes')
export class ScenesController {
  constructor(private readonly scenesService: ScenesService) {}

  @Post('generate')
  generate(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Body() dto: GenerateScenesDto,
  ) {
    return this.scenesService.enqueueGenerate(user.id, projectId, dto ?? {});
  }

  @Post(':sceneId/media')
  @UseInterceptors(FileInterceptor('file'))
  uploadMedia(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Param('sceneId') sceneId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.scenesService.uploadMedia(user.id, projectId, sceneId, file);
  }
}
