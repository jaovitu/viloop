import { AbsoluteFill } from 'remotion';
import { DynamicCaptions } from '../components/DynamicCaptions';
import { SceneLayer } from '../components/SceneLayer';
import type { VideoCompositionProps } from '../types';

export const ShortVideoComposition = ({
  captionConfig,
  scenes,
}: VideoCompositionProps) => {
  const activeScene = scenes[0];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#09090b',
        color: '#fafafa',
        fontFamily: 'sans-serif',
      }}
    >
      {activeScene ? (
        <>
          <SceneLayer scene={activeScene} />
          <DynamicCaptions
            captionConfig={captionConfig}
            timestamps={activeScene.timestamps}
          />
        </>
      ) : (
        <AbsoluteFill
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            padding: 64,
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 48, fontWeight: 700, letterSpacing: -1 }}>
            Viloop 9:16 Preview
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
