import * as ort from 'onnxruntime-web';
import ninada from 'ninada';

const modelBase = 'https://huggingface.co/gnumanth/ninada/resolve/25143ee2842dd7bd9e2955b94797d43590ca676e/onnx';

export async function loadNinada(language, voice) {
  const key = voice === 'female' ? `${language}_female` : language;
  const response = await fetch(`${modelBase}/${key}.onnx`);
  if (!response.ok) throw new Error(`Could not download the Ninada voice (HTTP ${response.status}).`);
  const session = await ort.InferenceSession.create(await response.arrayBuffer(), { executionProviders: ['wasm'] });
  try {
    return await ninada({ lang: language, voice, sessions: { [key]: session }, ort });
  } catch (error) {
    await session.release();
    throw error;
  }
}

export async function generateNinada(text, engine, { speed, variation, rhythm }) {
  const { pcm, meta } = await engine.synthesize(text, {
    tier: 'neural',
    rate: speed,
    noise: 0.4 * variation,
    noiseDuration: 0.3 * rhythm,
  });
  if (meta.tier !== 'neural_onnx' || !pcm.length) {
    throw new Error('The selected Ninada voice could not generate speech. Enter text in the selected language’s script and try again.');
  }
  return pcm;
}
