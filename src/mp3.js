const SAMPLE_RATE = 44100;
const FRAME_SIZE = 1152;

export async function encodeMp3(wav, bitrate) {
  const { Mp3Encoder } = await import('@breezystack/lamejs');
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const decoded = await context.decodeAudioData(await wav.arrayBuffer());
  const samples = decoded.getChannelData(0);
  const encoder = new Mp3Encoder(1, SAMPLE_RATE, bitrate);
  const pcm = new Int16Array(FRAME_SIZE);
  const chunks = [];

  for (let offset = 0; offset < samples.length; offset += FRAME_SIZE) {
    const length = Math.min(FRAME_SIZE, samples.length - offset);
    for (let i = 0; i < length; i++) {
      const sample = Math.max(-1, Math.min(1, samples[offset + i]));
      pcm[i] = sample < 0 ? sample * 32768 : sample * 32767;
    }
    const encoded = encoder.encodeBuffer(pcm.subarray(0, length));
    if (encoded.length) chunks.push(encoded);
  }
  chunks.push(encoder.flush());
  return new Blob(chunks, { type: 'audio/mpeg' });
}
