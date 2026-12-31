import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { S3StorageAdapter } from './s3-storage.adapter';

const sendMock = vi.fn();
const getSignedUrlMock = vi.fn();

vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: class {
    send = sendMock;
  },
  PutObjectCommand: class {
    input: unknown;
    constructor(input: unknown) {
      this.input = input;
    }
  },
  GetObjectCommand: class {
    input: unknown;
    constructor(input: unknown) {
      this.input = input;
    }
  },
  DeleteObjectCommand: class {
    input: unknown;
    constructor(input: unknown) {
      this.input = input;
    }
  },
}));

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: (...args: unknown[]) => getSignedUrlMock(...args),
}));

describe('S3StorageAdapter', () => {
  const config = {
    get: vi.fn((key: string, defaultValue?: string) => {
      const values: Record<string, string> = {
        AWS_REGION: 'us-east-1',
        AWS_S3_BUCKET: 'viloop-media-test',
        AWS_ACCESS_KEY_ID: 'test-key',
        AWS_SECRET_ACCESS_KEY: 'test-secret',
      };
      return values[key] ?? defaultValue;
    }),
  } as unknown as ConfigService;

  beforeEach(() => {
    sendMock.mockReset();
    getSignedUrlMock.mockReset();
    sendMock.mockResolvedValue({});
    getSignedUrlMock.mockResolvedValue(
      'https://viloop-media-test.s3.us-east-1.amazonaws.com/scenes/1.png?X-Amz-Signature=abc',
    );
  });

  it('uploads a buffer and returns the object key and URL', async () => {
    const adapter = new S3StorageAdapter(config);
    const body = Buffer.from('fake-image');

    const result = await adapter.upload({
      key: 'projects/p1/scenes/1.png',
      body,
      contentType: 'image/png',
    });

    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(sendMock.mock.calls[0][0]).toEqual({
      input: {
        Bucket: 'viloop-media-test',
        Key: 'projects/p1/scenes/1.png',
        Body: body,
        ContentType: 'image/png',
      },
    });
    expect(result).toEqual({
      key: 'projects/p1/scenes/1.png',
      url: 'https://viloop-media-test.s3.us-east-1.amazonaws.com/projects/p1/scenes/1.png',
    });
  });

  it('returns a signed URL for a stored object', async () => {
    const adapter = new S3StorageAdapter(config);

    const url = await adapter.getSignedUrl('projects/p1/output.mp4', 120);

    expect(getSignedUrlMock).toHaveBeenCalledTimes(1);
    expect(getSignedUrlMock.mock.calls[0][2]).toEqual({ expiresIn: 120 });
    expect(url).toContain('X-Amz-Signature=abc');
  });

  it('deletes an object by key', async () => {
    const adapter = new S3StorageAdapter(config);

    await adapter.delete('projects/p1/audio/1.wav');

    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(sendMock.mock.calls[0][0]).toEqual({
      input: {
        Bucket: 'viloop-media-test',
        Key: 'projects/p1/audio/1.wav',
      },
    });
  });
});
