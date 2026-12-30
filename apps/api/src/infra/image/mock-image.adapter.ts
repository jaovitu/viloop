import { deflateSync } from 'node:zlib';
import { Injectable } from '@nestjs/common';
import type { IImageGenerator } from '../../modules/scenes/image-generator.port';

const MOCK_WIDTH = 270;
const MOCK_HEIGHT = 480;

@Injectable()
export class MockImageAdapter implements IImageGenerator {
  async generate(params: {
    prompt: string;
    style: string;
    aspectRatio: '9:16';
  }): Promise<{ imageBuffer: Buffer; mimeType: string }> {
    if (params.aspectRatio !== '9:16') {
      throw new Error('MockImageAdapter only supports aspectRatio 9:16');
    }

    return {
      imageBuffer: this.buildPng(params.prompt, params.style),
      mimeType: 'image/png',
    };
  }

  private buildPng(prompt: string, style: string): Buffer {
    const seed = this.hash(`${style}:${prompt}`);
    const raw = Buffer.alloc((MOCK_WIDTH * 3 + 1) * MOCK_HEIGHT);

    for (let y = 0; y < MOCK_HEIGHT; y += 1) {
      const rowStart = y * (MOCK_WIDTH * 3 + 1);
      raw[rowStart] = 0;

      for (let x = 0; x < MOCK_WIDTH; x += 1) {
        const offset = rowStart + 1 + x * 3;
        const vertical = y / MOCK_HEIGHT;
        raw[offset] = Math.round(18 + vertical * 40 + ((seed + x) % 24));
        raw[offset + 1] = Math.round(12 + vertical * 18 + ((seed >> 3) % 16));
        raw[offset + 2] = Math.round(28 + (1 - vertical) * 70 + ((seed >> 6) % 32));
      }
    }

    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(MOCK_WIDTH, 0);
    ihdr.writeUInt32BE(MOCK_HEIGHT, 4);
    ihdr[8] = 8;
    ihdr[9] = 2;
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    return Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      this.pngChunk('IHDR', ihdr),
      this.pngChunk('IDAT', deflateSync(raw)),
      this.pngChunk('IEND', Buffer.alloc(0)),
    ]);
  }

  private pngChunk(type: string, data: Buffer): Buffer {
    const typeBuffer = Buffer.from(type, 'ascii');
    const chunk = Buffer.alloc(12 + data.length);
    chunk.writeUInt32BE(data.length, 0);
    typeBuffer.copy(chunk, 4);
    data.copy(chunk, 8);
    chunk.writeUInt32BE(this.crc32(Buffer.concat([typeBuffer, data])), 8 + data.length);
    return chunk;
  }

  private crc32(buffer: Buffer): number {
    let crc = 0xffffffff;
    for (let i = 0; i < buffer.length; i += 1) {
      crc ^= buffer[i];
      for (let bit = 0; bit < 8; bit += 1) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  private hash(value: string): number {
    let hash = 0;
    for (let i = 0; i < value.length; i += 1) {
      hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
    }
    return hash;
  }
}
