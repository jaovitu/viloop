import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, normalize, resolve, sep } from 'node:path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IStorageProvider } from '../../common/ports/storage-provider.port';

const DEFAULT_SIGNED_URL_EXPIRES_IN_SEC = 3600;

@Injectable()
export class LocalStorageAdapter implements IStorageProvider {
  private readonly rootDir: string;
  private readonly publicBaseUrl: string;
  private readonly signingSecret: string;

  constructor(private readonly configService: ConfigService) {
    this.rootDir = resolve(
      this.configService.get<string>(
        'STORAGE_LOCAL_DIR',
        join(process.cwd(), '.data', 'storage'),
      ),
    );
    const port = this.configService.get<string>('API_PORT', '3001');
    this.publicBaseUrl = this.configService
      .get<string>('API_PUBLIC_URL', `http://localhost:${port}`)
      .replace(/\/$/, '');
    this.signingSecret = this.configService.get<string>('JWT_SECRET', 'change-me');
  }

  async upload(params: {
    key: string;
    body: Buffer;
    contentType: string;
  }): Promise<{ key: string; url: string }> {
    const filePath = this.resolveKey(params.key);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, params.body);
    await writeFile(`${filePath}.content-type`, params.contentType, 'utf8');

    return {
      key: params.key,
      url: await this.getSignedUrl(params.key),
    };
  }

  async getSignedUrl(
    key: string,
    expiresInSec: number = DEFAULT_SIGNED_URL_EXPIRES_IN_SEC,
  ): Promise<string> {
    const expiresAt = Math.floor(Date.now() / 1000) + expiresInSec;
    const signature = this.sign(key, expiresAt);
    const encodedKey = encodeURIComponent(key);
    return `${this.publicBaseUrl}/media?key=${encodedKey}&exp=${expiresAt}&sig=${signature}`;
  }

  async delete(key: string): Promise<void> {
    const filePath = this.resolveKey(key);
    await unlink(filePath).catch(() => undefined);
    await unlink(`${filePath}.content-type`).catch(() => undefined);
  }

  async readObject(key: string): Promise<{ body: Buffer; contentType: string }> {
    const filePath = this.resolveKey(key);
    const body = await readFile(filePath);
    const contentType = await readFile(`${filePath}.content-type`, 'utf8').catch(
      () => 'application/octet-stream',
    );
    return { body, contentType };
  }

  verifySignature(key: string, expiresAt: number, signature: string): boolean {
    if (!Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) {
      return false;
    }

    const expected = this.sign(key, expiresAt);
    const left = Buffer.from(signature);
    const right = Buffer.from(expected);
    return left.length === right.length && timingSafeEqual(left, right);
  }

  private resolveKey(key: string): string {
    const normalized = normalize(key).replace(/^(\.\.(\/|\\|$))+/, '');
    const filePath = resolve(this.rootDir, normalized);
    if (filePath !== this.rootDir && !filePath.startsWith(this.rootDir + sep)) {
      throw new Error('Chave de storage inválida');
    }
    return filePath;
  }

  private sign(key: string, expiresAt: number): string {
    return createHmac('sha256', this.signingSecret)
      .update(`${key}:${expiresAt}`)
      .digest('hex');
  }
}
