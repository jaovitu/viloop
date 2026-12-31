import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LocalStorageAdapter } from './local-storage.adapter';

describe('LocalStorageAdapter', () => {
  let rootDir: string;
  let adapter: LocalStorageAdapter;

  beforeEach(async () => {
    rootDir = await mkdtemp(join(tmpdir(), 'viloop-storage-'));
    adapter = new LocalStorageAdapter({
      get: (key: string, fallback?: string) => {
        const values: Record<string, string> = {
          STORAGE_LOCAL_DIR: rootDir,
          API_PORT: '3001',
          API_PUBLIC_URL: 'http://localhost:3001',
          JWT_SECRET: 'test-secret',
        };
        return values[key] ?? fallback;
      },
    } as ConfigService);
  });

  afterEach(async () => {
    await rm(rootDir, { recursive: true, force: true });
  });

  it('uploads a buffer and returns a signed local URL', async () => {
    const result = await adapter.upload({
      key: 'projects/p1/scene.png',
      body: Buffer.from('png'),
      contentType: 'image/png',
    });

    expect(result.key).toBe('projects/p1/scene.png');
    expect(result.url).toContain('/media?key=');

    const stored = await adapter.readObject('projects/p1/scene.png');
    expect(stored.body.toString()).toBe('png');
    expect(stored.contentType).toBe('image/png');
  });
});
