export function createSilentWavDataUri(
  durationMs: number,
  sampleRate = 8000,
): string {
  const samples = Math.max(1, Math.round((durationMs / 1000) * sampleRate));
  const dataSize = samples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) {
      view.setUint8(offset + index, value.charCodeAt(index));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index] ?? 0);
  }

  return `data:audio/wav;base64,${btoa(binary)}`;
}

export function createPlaceholderMp4Blob(): Blob {
  const bytes = Uint8Array.from(
    atob(
      'AAAAGGZ0eXBpc29tAAAAAGlzb21pc28ybXA0MQAAAAhmcmVlAAAALG1kYXQAAAAA',
    ),
    (char) => char.charCodeAt(0),
  );
  return new Blob([bytes], { type: 'video/mp4' });
}
