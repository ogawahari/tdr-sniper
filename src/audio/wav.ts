// AudioBuffer (Web Audio) → 16-bit PCM WAV (Blob) エンコーダ。
// MediaRecorder は webm/opus などしか出さないため、ブラウザ側で
// AudioContext.decodeAudioData → AudioBuffer 経由で WAV 化する。
// Applio (RVC) は wav 入力前提なので、ブリッジに送る前にここを通す。

export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = Math.max(1, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2; // 16-bit PCM
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;
  const headerSize = 44;
  const totalSize = headerSize + dataSize;

  const ab = new ArrayBuffer(totalSize);
  const view = new DataView(ab);

  let offset = 0;
  function writeStr(s: string) {
    for (let i = 0; i < s.length; i += 1) {
      view.setUint8(offset, s.charCodeAt(i));
      offset += 1;
    }
  }
  function writeU32(v: number) {
    view.setUint32(offset, v, true);
    offset += 4;
  }
  function writeU16(v: number) {
    view.setUint16(offset, v, true);
    offset += 2;
  }

  // RIFF header
  writeStr("RIFF");
  writeU32(totalSize - 8);
  writeStr("WAVE");
  // fmt chunk
  writeStr("fmt ");
  writeU32(16);
  writeU16(1); // PCM
  writeU16(numChannels);
  writeU32(sampleRate);
  writeU32(byteRate);
  writeU16(blockAlign);
  writeU16(bytesPerSample * 8);
  // data chunk
  writeStr("data");
  writeU32(dataSize);

  // インターリーブして 16-bit に変換
  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c += 1) {
    channels.push(buffer.getChannelData(c));
  }
  for (let i = 0; i < numFrames; i += 1) {
    for (let c = 0; c < numChannels; c += 1) {
      let s = channels[c][i];
      // クリッピング
      if (s > 1) s = 1;
      else if (s < -1) s = -1;
      // 中央 0、±32767 にマップ
      const v = s < 0 ? s * 0x8000 : s * 0x7fff;
      view.setInt16(offset, v | 0, true);
      offset += 2;
    }
  }
  return new Blob([ab], { type: "audio/wav" });
}

// 任意の音声 Blob を WAV (16-bit PCM) に変換。
// 既に WAV ならそのまま返す。
export async function blobToWav(blob: Blob): Promise<Blob> {
  if (blob.type === "audio/wav" || blob.type === "audio/wave") {
    return blob;
  }
  const ab = await blob.arrayBuffer();
  // Web Audio の AudioContext は webm/opus / ogg / mp3 / m4a などを decode できる。
  const ac = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  try {
    const buffer = await ac.decodeAudioData(ab.slice(0));
    return audioBufferToWavBlob(buffer);
  } finally {
    await ac.close();
  }
}
