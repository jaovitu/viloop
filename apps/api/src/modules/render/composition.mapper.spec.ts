import { describe, expect, it } from 'vitest';
import { buildVideoCompositionProps } from './composition.mapper';

describe('buildVideoCompositionProps', () => {
  it('builds a 1080x1920 composition from signed scene assets', () => {
    const props = buildVideoCompositionProps({
      captionConfig: null,
      musicVolume: 0.15,
      scenes: [
        {
          id: 'scene-1',
          mediaUrl: 'https://signed/media.png',
          mediaType: 'image',
          audioUrl: 'https://signed/audio.wav',
          durationMs: 1800,
          motionEffect: 'ZOOM_IN',
          timestamps: [{ word: 'Olá', startMs: 0, endMs: 300 }],
        },
      ],
    });

    expect(props.width).toBe(1080);
    expect(props.height).toBe(1920);
    expect(props.scenes[0]?.mediaUrl).toContain('media.png');
    expect(props.captionConfig.preset).toBe('impact-dark');
  });
});
