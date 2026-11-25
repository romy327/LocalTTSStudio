import { InferenceSession, Tensor } from 'onnxruntime-web';

const modelUrl = 'https://huggingface.co/trysem/mms-tts-ml-ONNX/resolve/main';

async function fetchAsset(file) {
  const response = await fetch(`${modelUrl}/${file}`);
  if (!response.ok) throw new Error(`Could not download the Malayalam model asset ${file} (HTTP ${response.status}).`);
  return response;
}

export async function loadMalayalam() {
  const [model, vocab, tokenizer] = await Promise.all([
    fetchAsset('model.onnx').then((response) => response.arrayBuffer()),
    fetchAsset('vocab.json').then((response) => response.json()),
    fetchAsset('tokenizer_config.json').then((response) => response.json()),
  ]);
  const session = await InferenceSession.create(model, { executionProviders: ['wasm'] });
  const blank = BigInt(vocab[tokenizer.pad_token]);
  const generate = async (text) => {
    const ids = [blank];
    for (const character of text.normalize('NFC').toLowerCase().replace(/\s+/gu, ' ').trim()) {
      const id = vocab[character];
      if (id !== undefined) ids.push(BigInt(id), blank);
    }
    if (ids.length === 1) throw new Error('Enter Malayalam text to generate speech with this model.');
    const shape = [1, ids.length];
    const inputs = { input_ids: new Tensor('int64', ids, shape) };
    if (session.inputNames.includes('attention_mask')) {
      inputs.attention_mask = new Tensor('int64', new BigInt64Array(ids.length).fill(1n), shape);
    }
    const { waveform } = await session.run(inputs);
    return { audio: waveform.data, sampling_rate: 16000 };
  };
  generate.dispose = () => session.release();
  return generate;
}
