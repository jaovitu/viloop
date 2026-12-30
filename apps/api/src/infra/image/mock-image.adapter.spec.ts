import { describe, expect, it } from 'vitest';
import { MockImageAdapter } from './mock-image.adapter';

describe('MockImageAdapter', () => {
  const adapter = new MockImageAdapter();

  it('returns a valid 9:16 PNG buffer', async () => {
    const result = await adapter.generate({
      prompt: 'Navio solitário no Pacífico, noite, névoa baixa',
      style: 'Documentário Sombrio',
      aspectRatio: '9:16',
    });

    expect(result.mimeType).toBe('image/png');
    expect(result.imageBuffer.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );

    const width = result.imageBuffer.readUInt32BE(16);
    const height = result.imageBuffer.readUInt32BE(20);
    expect(width / height).toBeCloseTo(9 / 16, 5);
    expect(result.imageBuffer.includes(Buffer.from('IEND'))).toBe(true);
  });

  it('changes pixels when the prompt changes', async () => {
    const first = await adapter.generate({
      prompt: 'oceano escuro',
      style: 'cinematográfico',
      aspectRatio: '9:16',
    });
    const second = await adapter.generate({
      prompt: 'cidade iluminada',
      style: 'cinematográfico',
      aspectRatio: '9:16',
    });

    expect(first.imageBuffer.equals(second.imageBuffer)).toBe(false);
  });
});
