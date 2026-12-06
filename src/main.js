import { KokoroTTS } from 'kokoro-js';
import { pipeline } from '@huggingface/transformers';
import JSZip from 'jszip';
import { generatePiper, loadPiper } from './piper.js';
import { loadMalayalam } from './malayalam.js';
import { generateNinada, loadNinada } from './ninada.js';
import './style.css';
import logoUrl from './Logo.png';

const voices = [
  { id: 'bf_emma', name: 'Emma', accent: 'British English', kind: 'Female', featured: true },
  { id: 'bf_isabella', name: 'Isabella', accent: 'British English', kind: 'Female' },
  { id: 'bf_alice', name: 'Alice', accent: 'British English', kind: 'Female' },
  { id: 'bf_lily', name: 'Lily', accent: 'British English', kind: 'Female' },
  { id: 'bm_george', name: 'George', accent: 'British English', kind: 'Male' },
  { id: 'bm_fable', name: 'Fable', accent: 'British English', kind: 'Male' },
  { id: 'bm_daniel', name: 'Daniel', accent: 'British English', kind: 'Male' },
  { id: 'bm_lewis', name: 'Lewis', accent: 'British English', kind: 'Male' },
  { id: 'af_heart', name: 'Heart', accent: 'American English', kind: 'Female' },
  { id: 'af_bella', name: 'Bella', accent: 'American English', kind: 'Female' },
  { id: 'af_sarah', name: 'Sarah', accent: 'American English', kind: 'Female' },
  { id: 'am_michael', name: 'Michael', accent: 'American English', kind: 'Male' },
  ...['Alloy', 'Aoede', 'Jessica', 'Kore', 'Nicole', 'Nova', 'River', 'Sky'].map((name) => ({
    id: `af_${name.toLowerCase()}`, name, accent: 'American English', kind: 'Female',
  })),
  ...['Adam', 'Echo', 'Eric', 'Fenrir', 'Liam', 'Onyx', 'Puck', 'Santa'].map((name) => ({
    id: `am_${name.toLowerCase()}`, name, accent: 'American English', kind: 'Male',
  })),
];

const supertonicVoices = ['F1', 'F2', 'F3', 'F4', 'F5', 'M1', 'M2', 'M3', 'M4', 'M5'].map((id) => ({
  id, name: id, accent: 'Multilingual', kind: id.startsWith('F') ? 'Female' : 'Male',
}));
const supertonicId = 'onnx-community/Supertonic-TTS-2-ONNX';
const piperVoices = [
  ['alan-medium', 'Alan', 'Male', 22050],
  ['alba-medium', 'Alba', 'Female', 22050],
  ['aru-medium', 'Aru', '', 22050],
  ['jenny_dioco-medium', 'Jenny Dioco', 'Female', 22050],
  ['northern_english_male-medium', 'Northern English', 'Male', 22050],
  ['southern_english_female-low', 'Southern English', 'Female', 16000],
].map(([id, name, kind, sampleRate]) => ({ id: `en_GB-${id}`, name, kind, sampleRate, accent: 'British English' }));
const indicModels = {
  ml: { name: 'Malayalam' },
  ta: { name: 'Tamil', id: 'payam1394/traxlate-mms-tts-tam', dtype: 'q8' },
  hi: { name: 'Hindi', id: 'Xenova/mms-tts-hin', dtype: 'q8' },
};
const engines = new Map();
const speakerEmbeddings = new Map();
const selectedVoices = { kokoro: 'bf_emma', supertonic: 'F1', piper: piperVoices[0].id };
const state = { busy: false, mode: 'single', outputDir: null, currentUrl: null };
const app = document.querySelector('#app');

app.innerHTML = `
  <div class="shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="Local TTS Studio home"><img class="brand-logo" src="${logoUrl}" alt="" width="48" height="48" /><span>LOCAL<span class="brand-light">TTS</span> STUDIO</span></a>
      <div class="local-pill"><span class="pulse"></span> ON-DEVICE SYNTHESIS</div>
    </header>
    <main>
      <section class="intro">
        <div class="eyebrow">PRIVATE SPEECH WORKSPACE</div>
        <h1>Give your words<br /><span>a voice.</span></h1>
        <p>Generate natural speech on this computer. No API key, subscription, or cloud voice call.</p>
      </section>

      <section class="studio-card">
        <div class="editor-head">
          <div class="mode-tabs" role="tablist" aria-label="Generation mode">
            <button class="tab active" data-mode="single" role="tab" aria-selected="true">Single take</button>
            <button class="tab" data-mode="batch" role="tab" aria-selected="false">Batch lines</button>
          </div>
          <span id="char-count" class="muted">0 characters</span>
        </div>
        <div class="text-wrap">
          <label class="sr-only" for="script">Text to speak</label>
          <textarea id="script" maxlength="5000" placeholder="Type or paste the words you want to hear…">Welcome to Local TTS Studio. Ready to hear what your voice can do?

First, take a breath… then let the words flow. Now pick up the pace — a little quicker, a little brighter!

And the best part? You can make every line sound like your own. Let's get started!</textarea>
          <div class="text-footer"><span id="input-hint">One recording will be generated from this text.</span><button id="clear-text" class="text-button">Clear text</button></div>
        </div>

        <div id="batch-help" class="batch-help hidden"><strong>Batch format</strong><span>One recording per line. Add a filename or cue ID before a vertical bar.</span><code>INTRO | Welcome to Local TTS Studio.</code></div>

        <div class="control-caption">Insert <code>[pause=500]</code> for half a second of silence anywhere in a line.</div>
        <div class="controls">
          <div class="control-block">
            <label for="model">MODEL</label>
            <div class="select-wrap"><select id="model">
              <option value="kokoro">Kokoro 82M</option>
              <option value="piper">Piper British English</option>
              <option value="supertonic">Supertonic 2</option>
              <optgroup label="Indic languages">
                ${Object.entries(indicModels).map(([locale, { name }]) => `<option value="${locale}">${name}</option>`).join('')}
              </optgroup>
            </select><span class="select-chevron" aria-hidden="true">⌄</span></div>
            <div id="model-caption" class="control-caption"></div>
          </div>
          <div class="control-block voice-block">
            <label for="voice">VOICE</label>
            <div class="select-wrap"><span class="voice-dot">●</span><select id="voice"></select><span class="select-chevron">⌄</span></div>
            <div id="voice-caption" class="control-caption">British English · Female</div>
          </div>
          <div class="control-block speed-block">
            <div class="label-line"><label for="speed">SPEED</label><span id="speed-value" class="value-chip">1.00×</span></div>
            <input id="speed" type="range" min="0.75" max="1.25" step="0.05" value="1" aria-describedby="speed-caption" />
            <div id="speed-caption" class="range-labels"><span>Slower</span><span>Faster</span></div>
          </div>
          <div class="control-block format-block">
            <label>OUTPUT</label>
            <div class="format-value"><span class="wave-icon">♫</span><span id="output-format">WAV · 24 kHz</span></div>
            <div class="control-caption">Uncompressed mono audio</div>
          </div>
        </div>

        <details class="advanced">
          <summary>Advanced voice controls</summary>
          <div class="advanced-grid">
            <div class="control-block hidden" id="language-block">
              <label for="language">LANGUAGE</label>
              <div class="select-wrap"><select id="language"><option value="en">English</option><option value="ko">Korean</option><option value="es">Spanish</option><option value="pt">Portuguese</option><option value="fr">French</option></select><span class="select-chevron" aria-hidden="true">⌄</span></div>
            </div>
            <div class="control-block hidden" id="quality-block">
              <div class="label-line"><label for="quality">SYNTHESIS STEPS</label><output id="quality-value" class="value-chip" for="quality">5</output></div>
              <input id="quality" type="range" min="1" max="20" step="1" value="5" aria-describedby="quality-caption" />
              <div id="quality-caption" class="control-caption">Higher values take longer and can improve audio quality.</div>
            </div>
            <div class="control-block hidden" id="variation-block">
              <div class="label-line"><label for="variation">VOICE VARIATION</label><output id="variation-value" class="value-chip" for="variation">100%</output></div>
              <input id="variation" type="range" min="0" max="150" step="5" value="100" aria-describedby="variation-caption" />
              <div id="variation-caption" class="control-caption">Lower values reduce variation between takes.</div>
            </div>
            <div class="control-block hidden" id="rhythm-block">
              <div class="label-line"><label for="rhythm">RHYTHM VARIATION</label><output id="rhythm-value" class="value-chip" for="rhythm">100%</output></div>
              <input id="rhythm" type="range" min="0" max="150" step="5" value="100" aria-describedby="rhythm-caption" />
              <div id="rhythm-caption" class="control-caption">Lower values make syllable timing more consistent.</div>
            </div>
            <div class="control-block">
              <div class="label-line"><label for="pause">EXTRA SENTENCE PAUSE</label><output id="pause-value" class="value-chip" for="pause">0 ms</output></div>
              <input id="pause" type="range" min="0" max="1000" step="50" value="0" aria-describedby="pause-caption" />
              <div id="pause-caption" class="control-caption">Adds silence between sentences within each take.</div>
            </div>
            <div class="control-block">
              <div class="label-line"><label for="presence">VOICE PRESENCE</label><output id="presence-value" class="value-chip" for="presence">0 dB</output></div>
              <input id="presence" type="range" min="0" max="9" step="1" value="0" aria-describedby="presence-caption" />
              <div id="presence-caption" class="control-caption">Boosts upper midrange frequencies for clearer speech.</div>
            </div>
            <label class="toggle-control"><input id="normalize" type="checkbox" /><span>Normalize peak level<span class="control-caption">Sets each recording’s peak to −1 dBFS.</span></span></label>
          </div>
        </details>

        <div class="action-row">
          <button id="choose-folder" class="folder-button"><span>▣</span><span id="folder-label">Choose output folder</span></button>
          <button id="generate" class="generate-button"><span class="generate-icon">✦</span><span id="generate-label">Generate speech</span><span class="button-arrow">↗</span></button>
        </div>
        <div id="progress-area" class="progress-area hidden"><div class="progress-track"><div id="progress-bar"></div></div><div id="status-line" role="status">Preparing the speech model…</div></div>
      </section>

      <section id="result" class="result-card hidden">
        <div class="result-top"><div><div class="eyebrow">YOUR TAKE</div><h2 id="result-title">Speech generated</h2></div><button id="download" class="download-button">↓ <span>Download WAV</span></button></div>
        <audio id="player" controls></audio>
        <div class="take-actions"><span id="take-details" class="control-caption"></span><button id="pin-take" type="button" class="text-button">Pin as reference</button></div>
        <div id="reference-take" class="reference-take hidden">
          <div class="take-actions"><strong>Reference take</strong><button id="clear-reference" type="button" class="text-button">Remove reference</button></div>
          <div id="reference-details" class="control-caption"></div>
          <audio id="reference-player" aria-label="Reference take" controls></audio>
        </div>
      </section>

      <section class="footnote"><span class="lock-icon">⌑</span><span>Models and voices download from Hugging Face on first use. Speech is synthesized in your browser.</span></section>
    </main>
    <footer><span>LOCAL TTS STUDIO</span><span>Kokoro · Piper · Supertonic · Ninada · MMS</span></footer>
  </div>`;

const $ = (selector) => document.querySelector(selector);
const textArea = $('#script');
const generateButton = $('#generate');
const generateLabel = $('#generate-label');
const statusLine = $('#status-line');
const progressBar = $('#progress-bar');
const progressArea = $('#progress-area');
const result = $('#result');
const player = $('#player');
const downloadButton = $('#download');
const referencePlayer = $('#reference-player');
let currentTake;

$('#pin-take').addEventListener('click', () => {
  if (!currentTake) return;
  clearReference();
  referencePlayer.src = URL.createObjectURL(currentTake.blob);
  $('#reference-details').textContent = currentTake.description;
  $('#reference-take').classList.remove('hidden');
});

function clearReference() {
  if (referencePlayer.src) URL.revokeObjectURL(referencePlayer.src);
  referencePlayer.removeAttribute('src');
  referencePlayer.load();
  $('#reference-take').classList.add('hidden');
}

$('#clear-reference').addEventListener('click', clearReference);
player.addEventListener('play', () => referencePlayer.pause());
referencePlayer.addEventListener('play', () => player.pause());
const voiceSelect = $('#voice');
const modelSelect = $('#model');
const speedInput = $('#speed');

function getVoiceCatalog(model) {
  if (model === 'supertonic') return supertonicVoices;
  if (model === 'piper') return piperVoices;
  if (indicModels[model]) {
    const accent = indicModels[model].name;
    return [
      { id: 'female', name: 'Ninada Female', accent },
      { id: 'male', name: 'Ninada Male', accent },
      { id: 'default', name: 'Original MMS voice', accent },
    ];
  }
  return voices;
}

function getSampleRate(model, voice) {
  if (model === 'supertonic') return 44100;
  if (model === 'piper') return piperVoices.find((item) => item.id === voice).sampleRate;
  return indicModels[model] && voice === 'default' ? 16000 : 24000;
}

function updateVoiceCaption() {
  const model = modelSelect.value;
  const voice = getVoiceCatalog(model).find((item) => item.id === voiceSelect.value);
  $('#voice-caption').textContent = [voice.accent, voice.kind].filter(Boolean).join(' · ');
  $('#output-format').textContent = `WAV · ${getSampleRate(model, voice.id) / 1000} kHz`;
  const isMms = Boolean(indicModels[model] && voice.id === 'default');
  const hasVariation = model === 'piper' || Boolean(indicModels[model] && !isMms);
  $('#variation-block').classList.toggle('hidden', !hasVariation);
  $('#rhythm-block').classList.toggle('hidden', !hasVariation);
  speedInput.disabled = isMms;
  $('#speed-caption').innerHTML = isMms ? 'This voice uses a fixed speaking pace.' : '<span>Slower</span><span>Faster</span>';
  speedInput.dispatchEvent(new Event('input'));
  if (isMms) $('#speed-value').textContent = 'Fixed';
}

function updateModelControls() {
  const model = modelSelect.value;
  const isSupertonic = model === 'supertonic';
  const indic = indicModels[model];
  const catalog = getVoiceCatalog(model);
  const description = { supertonic: 'Five languages', piper: 'British English', kokoro: 'British and American English' };
  voiceSelect.replaceChildren(...catalog.map((voice) => new Option(
    [voice.name, isSupertonic ? voice.kind : (model === 'kokoro' ? voice.accent : ''), voice.featured ? 'Recommended' : ''].filter(Boolean).join(' · '),
    voice.id,
  )));
  voiceSelect.value = selectedVoices[model] ?? catalog[0].id;
  $('#model-caption').textContent = indic ? `Enter text in ${indic.name}` : `${description[model]} · ${catalog.length} voices`;
  $('#language-block').classList.toggle('hidden', !isSupertonic);
  $('#quality-block').classList.toggle('hidden', !isSupertonic);
  speedInput.min = isSupertonic ? '0.80' : '0.75';
  speedInput.max = isSupertonic ? '1.20' : '1.25';
  updateVoiceCaption();
}

function updateCount() {
  const count = textArea.value.length;
  $('#char-count').textContent = `${count.toLocaleString()} character${count === 1 ? '' : 's'}`;
}
updateCount();
textArea.addEventListener('input', updateCount);

document.querySelectorAll('.tab').forEach((tab) => tab.addEventListener('click', () => {
  state.mode = tab.dataset.mode;
  document.querySelectorAll('.tab').forEach((item) => {
    const active = item === tab;
    item.classList.toggle('active', active);
    item.setAttribute('aria-selected', String(active));
  });
  const batch = state.mode === 'batch';
  $('#batch-help').classList.toggle('hidden', !batch);
  $('#input-hint').textContent = batch ? 'Each non-empty line becomes its own audio clip.' : 'One recording will be generated from this text.';
  generateLabel.textContent = batch ? 'Generate batch' : 'Generate speech';
  updateCount();
}));

$('#clear-text').addEventListener('click', () => { textArea.value = ''; updateCount(); textArea.focus(); });
for (const [id, format] of Object.entries({
  speed: (value) => `${Number(value).toFixed(2)}×`,
  variation: (value) => `${value}%`,
  rhythm: (value) => `${value}%`,
  quality: (value) => value,
  pause: (value) => `${value} ms`,
  presence: (value) => `${value} dB`,
})) {
  $(`#${id}`).addEventListener('input', (event) => {
    $(`#${id}-value`).textContent = format(event.target.value);
  });
}
modelSelect.addEventListener('change', updateModelControls);
voiceSelect.addEventListener('change', () => {
  selectedVoices[modelSelect.value] = voiceSelect.value;
  updateVoiceCaption();
});
updateModelControls();

$('#choose-folder').addEventListener('click', async () => {
  if (!window.showDirectoryPicker) {
    setStatus('Your browser does not support direct folder saving. Generated files will download normally.', 'warning');
    progressArea.classList.remove('hidden');
    return;
  }
  try {
    state.outputDir = await window.showDirectoryPicker({ mode: 'readwrite' });
    $('#folder-label').textContent = state.outputDir.name;
    $('#choose-folder').classList.add('selected');
  } catch (error) {
    if (error.name !== 'AbortError') setStatus(`Could not select folder: ${error.message}`, 'error');
  }
});

function setStatus(message, kind = '') {
  statusLine.textContent = message;
  statusLine.dataset.kind = kind;
}

async function loadModel({ model, voice }) {
  if (model === 'piper') {
    setStatus('Preparing the Piper voice. The first download may take a few minutes…');
    progressBar.style.width = '12%';
    return loadPiper(voice);
  }
  const indic = indicModels[model];
  const isNinada = indic && voice !== 'default';
  const key = indic ? `${model}:${voice}` : model;
  if (engines.has(key)) return engines.get(key);
  const name = indic ? `${indic.name} ${isNinada ? `Ninada ${voice}` : 'MMS'}` : (model === 'supertonic' ? 'Supertonic 2' : 'Kokoro 82M');
  setStatus(`Loading ${name}. The first download may take a few minutes…`);
  progressBar.style.width = '12%';
  let engine;
  if (indic) {
    for (const [loadedKey, loadedEngine] of engines) {
      if (loadedKey.includes(':')) {
        await loadedEngine.dispose();
        engines.delete(loadedKey);
      }
    }
    if (isNinada) {
      engine = await loadNinada(model, voice);
    } else {
      engine = model === 'ml' ? await loadMalayalam() : await pipeline('text-to-speech', indic.id, { device: 'wasm', dtype: indic.dtype });
    }
  } else if (model === 'supertonic') {
    engine = await pipeline('text-to-speech', supertonicId, { device: 'wasm', dtype: 'fp32' });
  } else {
    const kokoroId = 'onnx-community/Kokoro-82M-v1.0-ONNX';
    if (navigator.gpu) {
      try {
        setStatus('Preparing the model for your graphics processor…');
        engine = await KokoroTTS.from_pretrained(kokoroId, { dtype: 'fp32', device: 'webgpu' });
      } catch {
        setStatus('Using the compatible CPU mode instead…', 'warning');
      }
    }
    engine ??= await KokoroTTS.from_pretrained(kokoroId, { dtype: 'q8', device: 'wasm' });
  }
  engines.set(key, engine);
  return engine;
}

async function getSpeakerEmbedding(voice) {
  if (!speakerEmbeddings.has(voice)) {
    const response = await fetch(`https://huggingface.co/${supertonicId}/resolve/main/voices/${voice}.bin`);
    if (!response.ok) throw new Error(`Could not download Supertonic voice ${voice} (HTTP ${response.status}).`);
    speakerEmbeddings.set(voice, new Float32Array(await response.arrayBuffer()));
  }
  return speakerEmbeddings.get(voice);
}

function splitLongText(text, language) {
  const limit = 240;
  const words = new Intl.Segmenter(language, { granularity: 'word' }).segment(text);
  const chunks = [];
  let chunk = '';
  for (const { segment } of words) {
    for (const piece of segment.length > limit ? segment.match(/.{1,240}/gsu) : [segment]) {
      if (chunk.length + piece.length > limit && chunk.trim()) {
        chunks.push(chunk.trim());
        chunk = '';
      }
      chunk += piece;
    }
  }
  if (chunk.trim()) chunks.push(chunk.trim());
  return chunks;
}

async function synthesize(text, engine, settings) {
  const { model, voice, speed, language, quality, pause } = settings;
  const supertonic = model === 'supertonic';
  const indic = indicModels[model];
  const sampleRate = getSampleRate(model, voice);
  const sentences = pause
    ? Array.from(new Intl.Segmenter(language, { granularity: 'sentence' }).segment(text), ({ segment }) => segment.trim()).filter(Boolean)
    : [text];
  const parts = [];
  let length = 0;
  const pauseSamples = Math.round(sampleRate * pause / 1000);
  const embedding = supertonic ? await getSpeakerEmbedding(voice) : null;
  for (const sentence of sentences) {
    const chunks = model === 'kokoro' ? [sentence] : splitLongText(sentence, language);
    for (const chunk of chunks) {
      let audio;
      if (supertonic) {
        audio = await engine(`<${language}>${chunk}</${language}>`, { speaker_embeddings: embedding, num_inference_steps: quality, speed });
      } else if (indic) {
        audio = voice === 'default' ? await engine(chunk) : await generateNinada(chunk, engine, settings);
      } else if (model === 'piper') {
        audio = await generatePiper(chunk, engine, settings);
      } else {
        audio = await engine.generate(chunk, { voice, speed });
      }
      const samples = getAudioData(audio);
      parts.push({ samples, offset: length });
      length += samples.length;
    }
    length += pauseSamples;
  }
  const audio = new Float32Array(length - pauseSamples);
  for (const { samples, offset } of parts) audio.set(samples, offset);
  return { audio, sampling_rate: sampleRate };
}

function parsePauses(text) {
  const parts = text.split(/(\[pause\s*=\s*[^\]\r\n]*\])/gi).map((part, index) => {
    if (index % 2 === 0) return part.trim();
    const value = /^\[pause\s*=\s*(\d{1,4})\s*\]$/i.exec(part)?.[1];
    if (value === undefined || Number(value) > 5000) {
      throw new Error('Use a timed pause from 0 to 5000 ms, such as [pause=500].');
    }
    return Number(value);
  }).filter((part) => part !== '');
  if (!parts.some((part) => typeof part === 'string')) throw new Error('Add some text for the voice to speak.');
  return parts;
}

async function synthesizeWithPauses(parts, engine, settings) {
  if (parts.length === 1) return synthesize(parts[0], engine, settings);
  const sampleRate = getSampleRate(settings.model, settings.voice);
  const segments = [];
  let length = 0;
  for (const part of parts) {
    if (typeof part === 'number') {
      length += Math.round(part * sampleRate / 1000);
    } else {
      const { audio } = await synthesize(part, engine, settings);
      segments.push({ audio, offset: length });
      length += audio.length;
    }
  }
  const audio = new Float32Array(length);
  for (const segment of segments) audio.set(segment.audio, segment.offset);
  return { audio, sampling_rate: sampleRate };
}

async function processAudio(output, { presence, normalize }) {
  const { audio, sampling_rate: sampleRate } = output;
  let samples = audio;
  if (presence && samples.length) {
    const context = new OfflineAudioContext(1, samples.length, sampleRate);
    const source = context.createBufferSource();
    source.buffer = context.createBuffer(1, samples.length, sampleRate);
    source.buffer.copyToChannel(samples, 0);
    const filter = context.createBiquadFilter();
    filter.type = 'peaking';
    filter.frequency.value = 3000;
    filter.Q.value = 0.8;
    filter.gain.value = presence;
    source.connect(filter);
    filter.connect(context.destination);
    source.start();
    samples = (await context.startRendering()).getChannelData(0);
  }
  if (presence || normalize) {
    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    const target = 10 ** (-1 / 20);
    if (peak > 0 && (normalize || peak > target)) {
      const gain = target / peak;
      samples = samples.map((sample) => sample * gain);
    }
  }
  return { audio: samples, sampling_rate: sampleRate };
}

function getAudioData(output) {
  const samples = output?.audio ?? output?.data ?? output;
  if (samples instanceof Float32Array) return samples;
  if (ArrayBuffer.isView(samples)) return Float32Array.from(samples);
  if (samples?.data && ArrayBuffer.isView(samples.data)) return Float32Array.from(samples.data);
  throw new Error('The speech model returned an audio format this app cannot save.');
}

function toWavBlob(output) {
  const samples = getAudioData(output);
  const sampleRate = output?.sampling_rate ?? output?.sampleRate ?? 24000;
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeText = (offset, value) => [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
  writeText(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); writeText(8, 'WAVE');
  writeText(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); writeText(36, 'data'); view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (const sample of samples) {
    const clipped = Math.max(-1, Math.min(1, sample));
    view.setInt16(offset, clipped < 0 ? clipped * 32768 : clipped * 32767, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

function safeName(name) {
  return (name || 'speech').replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim().slice(0, 80) || 'speech';
}

async function saveFile(filename, blob) {
  if (state.outputDir) {
    const permission = await state.outputDir.requestPermission({ mode: 'readwrite' });
    if (permission !== 'granted') throw new Error('Folder write permission was not granted.');
    const handle = await state.outputDir.getFileHandle(filename, { create: true });
    const writer = await handle.createWritable();
    await writer.write(blob);
    await writer.close();
  } else {
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href; link.download = filename; link.click();
    setTimeout(() => URL.revokeObjectURL(href), 30_000);
  }
}

function parseLines() {
  const lines = textArea.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return lines.map((line, index) => {
    const match = line.match(/^([^|]{1,80})\s*\|\s*(.+)$/);
    return match
      ? { name: safeName(match[1]), text: match[2].trim() }
      : { name: `line-${String(index + 1).padStart(2, '0')}`, text: line };
  }).filter((line) => line.text);
}

function showSingle(blob, label, settings) {
  if (state.currentUrl) URL.revokeObjectURL(state.currentUrl);
  const voice = getVoiceCatalog(settings.model).find(({ id }) => id === settings.voice);
  const pace = settings.voice === 'default' ? 'Fixed pace' : `${settings.speed.toFixed(2)}×`;
  const description = `${voice.name} · ${pace} · ${settings.pause} ms extra sentence pause`;
  currentTake = { blob, description };
  $('#take-details').textContent = description;
  state.currentUrl = URL.createObjectURL(blob);
  player.src = state.currentUrl;
  $('#result-title').textContent = label;
  result.classList.remove('hidden');
  result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

generateButton.addEventListener('click', async () => {
  if (state.busy) return;
  const items = state.mode === 'batch' ? parseLines() : [{ name: 'speech', text: textArea.value.trim() }];
  if (!items.length || !items[0].text) {
    setStatus('Add some text to speak first.', 'warning');
    progressArea.classList.remove('hidden');
    return;
  }
  state.busy = true;
  generateButton.disabled = true;
  progressArea.classList.remove('hidden');
  const model = modelSelect.value;
  const settings = {
    model,
    voice: voiceSelect.value,
    speed: Number(speedInput.value),
    language: model === 'supertonic' ? $('#language').value : indicModels[model] ? model : 'en',
    variation: Number($('#variation').value) / 100,
    rhythm: Number($('#rhythm').value) / 100,
    quality: Number($('#quality').value),
    pause: Number($('#pause').value),
    presence: Number($('#presence').value),
    normalize: $('#normalize').checked,
  };
  try {
    const scripts = items.map(({ text }) => parsePauses(text));
    const tts = await loadModel(settings);
    const clips = [];
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      setStatus(`Generating ${index + 1} of ${items.length}: ${item.name}…`);
      progressBar.style.width = `${Math.round(15 + ((index + 1) / items.length) * 85)}%`;
      const generated = await synthesizeWithPauses(scripts[index], tts, settings);
      const processed = await processAudio(generated, settings);
      clips.push({ name: `${item.name}.wav`, blob: toWavBlob(processed) });
    }
    if (clips.length === 1) {
      showSingle(clips[0].blob, clips[0].name, settings);
      setStatus('Speech is ready.', 'success');
    } else {
      setStatus(`Generated ${clips.length} WAV files. Preparing your batch download…`);
      const zip = new JSZip();
      clips.forEach((clip) => zip.file(clip.name, clip.blob));
      const archive = await zip.generateAsync({ type: 'blob' });
      const filename = `tts-batch-${new Date().toISOString().slice(0, 10)}.zip`;
      await saveFile(filename, archive);
      setStatus(`Saved ${clips.length} WAV files in ${filename}.`, 'success');
    }
  } catch (error) {
    console.error(error);
    setStatus(error.message || 'Speech generation failed. Check your internet connection for the first model download.', 'error');
  } finally {
    state.busy = false;
    generateButton.disabled = false;
    generateLabel.textContent = state.mode === 'batch' ? 'Generate batch' : 'Generate speech';
  }
});

downloadButton.addEventListener('click', async () => {
  try {
    if (!player.src) return;
    const blob = await (await fetch(player.src)).blob();
    await saveFile(`${safeName($('#result-title').textContent.replace(/\.wav$/i, ''))}.wav`, blob);
  } catch (error) {
    setStatus(`Download failed: ${error.message}`, 'error');
  }
});
