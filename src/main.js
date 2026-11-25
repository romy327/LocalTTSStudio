import { KokoroTTS } from 'kokoro-js';
import JSZip from 'jszip';
import './style.css';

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
];

const state = { tts: null, loading: false, busy: false, mode: 'single', outputDir: null, currentUrl: null };
const app = document.querySelector('#app');

app.innerHTML = `
  <div class="shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="Local TTS Studio home"><span class="brand-mark">◖</span><span>LOCAL<span class="brand-light">TTS</span></span></a>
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
          <textarea id="script" maxlength="5000" placeholder="Type or paste the words you want to hear…">Guardian, the Client Information Maze Archive is under attack. Recover ten policies across three levels. Prepare your Hoverboard. Launch the mission.</textarea>
          <div class="text-footer"><span id="input-hint">One recording will be generated from this text.</span><button id="clear-text" class="text-button">Clear text</button></div>
        </div>

        <div id="batch-help" class="batch-help hidden"><strong>Batch format</strong><span>One recording per line. Add a filename or cue ID before a vertical bar.</span><code>DH001 | Guardian, the Archive is under attack.</code></div>

        <div class="controls">
          <div class="control-block voice-block">
            <label for="voice">VOICE</label>
            <div class="select-wrap"><span class="voice-dot">●</span><select id="voice"></select><span class="select-chevron">⌄</span></div>
            <div id="voice-caption" class="control-caption">British English · Female</div>
          </div>
          <div class="control-block speed-block">
            <div class="label-line"><label for="speed">SPEED</label><span id="speed-value" class="value-chip">1.00×</span></div>
            <input id="speed" type="range" min="0.75" max="1.25" step="0.05" value="1" />
            <div class="range-labels"><span>Slower</span><span>Faster</span></div>
          </div>
          <div class="control-block format-block">
            <label>OUTPUT</label>
            <div class="format-value"><span class="wave-icon">♫</span> WAV · 24 kHz</div>
            <div class="control-caption">Uncompressed mono audio</div>
          </div>
        </div>

        <div class="action-row">
          <button id="choose-folder" class="folder-button"><span>▣</span><span id="folder-label">Choose output folder</span></button>
          <button id="generate" class="generate-button"><span class="generate-icon">✦</span><span id="generate-label">Generate speech</span><span class="button-arrow">↗</span></button>
        </div>
        <div id="progress-area" class="progress-area hidden"><div class="progress-track"><div id="progress-bar"></div></div><div id="status-line">Preparing the speech model…</div></div>
      </section>

      <section id="result" class="result-card hidden">
        <div class="result-top"><div><div class="eyebrow">YOUR TAKE</div><h2 id="result-title">Speech generated</h2></div><button id="download" class="download-button">↓ <span>Download WAV</span></button></div>
        <audio id="player" controls></audio>
      </section>

      <section class="footnote"><span class="lock-icon">⌑</span><span>Speech is synthesized in your browser. The model downloads once from Hugging Face, then stays cached for later sessions.</span></section>
    </main>
    <footer><span>LOCAL TTS STUDIO</span><span>Powered by Kokoro · Open weights</span></footer>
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
const voiceSelect = $('#voice');

for (const voice of voices) {
  const option = document.createElement('option');
  option.value = voice.id;
  option.textContent = `${voice.name} · ${voice.accent}${voice.featured ? ' · Recommended' : ''}`;
  voiceSelect.append(option);
}
voiceSelect.value = 'bf_emma';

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
$('#speed').addEventListener('input', (event) => { $('#speed-value').textContent = `${Number(event.target.value).toFixed(2)}×`; });
voiceSelect.addEventListener('change', () => {
  const voice = voices.find((item) => item.id === voiceSelect.value);
  $('#voice-caption').textContent = `${voice.accent} · ${voice.kind}`;
});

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

async function loadModel() {
  if (state.tts) return state.tts;
  if (state.loading) throw new Error('The model is already loading.');
  state.loading = true;
  progressArea.classList.remove('hidden');
  setStatus('Loading the speech model. The first download may take a few minutes…');
  progressBar.style.width = '12%';
  try {
    const modelId = 'onnx-community/Kokoro-82M-v1.0-ONNX';
    if (navigator.gpu) {
      try {
        setStatus('Preparing the model for your graphics processor…');
        state.tts = await KokoroTTS.from_pretrained(modelId, { dtype: 'fp32', device: 'webgpu' });
      } catch (gpuError) {
        setStatus('Using the compatible CPU mode instead…', 'warning');
        state.tts = await KokoroTTS.from_pretrained(modelId, { dtype: 'q8', device: 'wasm' });
      }
    } else {
      state.tts = await KokoroTTS.from_pretrained(modelId, { dtype: 'q8', device: 'wasm' });
    }
    progressBar.style.width = '100%';
    return state.tts;
  } finally {
    state.loading = false;
  }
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

function showSingle(blob, label) {
  if (state.currentUrl) URL.revokeObjectURL(state.currentUrl);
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
  result.classList.add('hidden');
  try {
    const tts = await loadModel();
    const voice = voiceSelect.value;
    const speed = Number($('#speed').value);
    const clips = [];
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      setStatus(`Generating ${index + 1} of ${items.length}: ${item.name}…`);
      progressBar.style.width = `${Math.round(15 + ((index + 1) / items.length) * 85)}%`;
      const generated = await tts.generate(item.text, { voice, speed });
      clips.push({ name: `${item.name}.wav`, blob: toWavBlob(generated) });
    }
    if (clips.length === 1) {
      showSingle(clips[0].blob, clips[0].name);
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
