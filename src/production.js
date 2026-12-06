export function pronunciationRules(source) {
  const replacements = new Map();
  for (const [index, line] of source.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    const separator = line.indexOf('=');
    const word = separator < 0 ? '' : line.slice(0, separator).trim();
    const spoken = line.slice(separator + 1).trim();
    if (!word || !spoken) throw new Error(`Dictionary line ${index + 1} needs a word and spoken form, separated by =.`);
    replacements.set(word.toLowerCase(), spoken);
  }
  if (!replacements.size) return (text) => text;
  const escaped = [...replacements.keys()].sort((a, b) => b.length - a.length)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_])(?:${escaped.join('|')})(?![\\p{L}\\p{M}\\p{N}_])`, 'giu');
  return (text) => text.replace(pattern, (word) => replacements.get(word.toLowerCase()) ?? word);
}

export async function prepareExport({ audio, sampling_rate: nativeRate }, { exportRate, trim }) {
  let samples = audio;
  if (trim) {
    const audible = (sample) => Math.abs(sample) >= 0.003;
    const first = samples.findIndex(audible);
    if (first >= 0) {
      const margin = Math.round(nativeRate * 0.025);
      samples = samples.subarray(Math.max(0, first - margin), samples.findLastIndex(audible) + 1 + margin);
    }
  }
  const rate = exportRate || nativeRate;
  if (rate === nativeRate || !samples.length) return { audio: samples, sampling_rate: rate };
  const context = new OfflineAudioContext(1, Math.ceil(samples.length * rate / nativeRate), rate);
  const source = context.createBufferSource();
  source.buffer = context.createBuffer(1, samples.length, nativeRate);
  source.buffer.copyToChannel(samples, 0);
  source.connect(context.destination);
  source.start();
  return { audio: (await context.startRendering()).getChannelData(0), sampling_rate: rate };
}
