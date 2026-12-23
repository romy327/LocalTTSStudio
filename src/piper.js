import { InferenceSession, Tensor } from 'onnxruntime-web';
import { phonemize } from 'phonemizer';

const voiceBase = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB';
let activeVoice;
let activeEngine;

async function fetchVoiceFile(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not download the Piper voice (HTTP ${response.status}).`);
  return response;
}

export async function loadPiper(voice) {
  if (activeVoice === voice) return activeEngine;
  const [, name, quality] = voice.split('-');
  const url = `${voiceBase}/${name}/${quality}/${voice}.onnx`;
  const [config, model] = await Promise.all([
    fetchVoiceFile(`${url}.json`).then((response) => response.json()),
    fetchVoiceFile(url).then((response) => response.arrayBuffer()),
  ]);
  const session = await InferenceSession.create(model, { executionProviders: ['wasm'] });
  const previous = activeEngine;
  activeEngine = { config, session };
  activeVoice = voice;
  await previous?.session.release();
  return activeEngine;
}

export function getActivePiperVoice() {
  return activeVoice;
}

export async function clearPiperCache() {
  const previous = activeEngine;
  activeEngine = undefined;
  activeVoice = undefined;
  await previous?.session.release();
}

export async function generatePiper(text, { config, session }, { speed, variation, rhythm }) {
  const { phoneme_id_map: ids, inference, espeak, audio } = config;
  const phonemes = [];
  // eSpeak returns clauses without punctuation. Restore their punctuation for Piper.
  for (const clause of text.match(/[^,.!?;:]+[,.!?;:]*/gu) ?? []) {
    const punctuation = clause.match(/[,.!?;:]+$/u)?.[0] ?? '';
    const sounds = await phonemize(clause, espeak.voice);
    if (sounds.length) phonemes.push(sounds.join(' '), punctuation, ' ');
  }

  const sequence = [...ids['^'], ...ids['_']];
  const prefixLength = sequence.length;
  for (const symbol of phonemes.join('').trim().normalize('NFD')) {
    if (ids[symbol]) sequence.push(...ids[symbol], ...ids['_']);
  }
  if (sequence.length === prefixLength) throw new Error('No pronounceable text was found for the selected Piper voice.');
  sequence.push(...ids['$']);

  const inputs = {
    input: new Tensor('int64', BigInt64Array.from(sequence, (id) => BigInt(id)), [1, sequence.length]),
    input_lengths: new Tensor('int64', [BigInt(sequence.length)], [1]),
    scales: new Tensor('float32', [
      inference.noise_scale * variation,
      inference.length_scale / speed,
      inference.noise_w * rhythm,
    ], [3]),
  };
  if (session.inputNames.includes('sid')) {
    inputs.sid = new Tensor('int64', [0n], [1]);
  }
  const { output } = await session.run(inputs);
  return { audio: output.data, sampling_rate: audio.sample_rate };
}
