import {
  Controller,
  Get,
  Inject,
  NotFoundException,
  Query,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../../common/auth/public.decorator';
import {
  STORAGE_PROVIDER,
  type IStorageProvider,
} from '../../common/ports/storage-provider.port';
import { LocalStorageAdapter } from './local-storage.adapter';

@Controller('media')
export class MediaController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
  ) {}

  @Public()
  @Get()
  async getMedia(
    @Query('key') key: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
    @Res() response: Response,
  ) {
    if (!(this.storage instanceof LocalStorageAdapter)) {
      throw new NotFoundException('Mídia local indisponível');
    }

    if (!key || !exp || !sig) {
      throw new UnauthorizedException('URL de mídia inválida');
    }

    if (!this.storage.verifySignature(key, Number(exp), sig)) {
      throw new UnauthorizedException('URL de mídia expirada ou inválida');
    }

    try {
      const object = await this.storage.readObject(key);
      response.setHeader('Content-Type', object.contentType);
      response.send(object.body);
    } catch {
      throw new NotFoundException('Arquivo não encontrado');
    }
  }
}
