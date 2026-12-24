import { KokoroTTS } from 'kokoro-js';
import { pipeline } from '@huggingface/transformers';
import JSZip from 'jszip';
import { createSelectPicker, enhanceSelect } from './voicePicker.js';
import { encodeMp3 } from './mp3.js';
import { clearPiperCache, generatePiper, getActivePiperVoice, loadPiper } from './piper.js';
import { clearAllCaches, formatBytes, getCacheDetails, inspectCaches } from './cache.js';
import { loadMalayalam } from './malayalam.js';
import { generateNinada, loadNinada } from './ninada.js';
import './style.css';
import { prepareExport, pronunciationRules } from './production.js';
import logoUrl from './Logo.png';
import { generateGoogleSpeech, googleRequest, googleSamples, studioVoices } from './google.js';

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
let googleVoices = studioVoices;
const savedGoogleVoices = new Map();
let googleConnected = false;
const state = { busy: false, mode: 'single', outputDir: null, currentUrl: null };
const app = document.querySelector('#app');

app.innerHTML = `
  <div class="shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="Local TTS Studio home"><img class="brand-logo" src="${logoUrl}" alt="" width="48" height="48" /><span>LOCAL<span class="brand-light">TTS</span> STUDIO</span></a>
      <div class="local-pill"><span class="pulse"></span><span id="synthesis-location">ON-DEVICE SYNTHESIS</span></div>
    </header>
    <main>
      <section class="intro">
        <h1>Give your words<br /><span>a voice.</span></h1>
        <p>Generate speech with an on-device voice or connect Google AI Studio for Gemini voices.</p>
      </section>

      <section class="studio-card">
        <div class="editor-head">
          <div class="mode-tabs" role="tablist" aria-label="Generation mode">
            <button class="tab active" data-mode="single" role="tab" aria-selected="true">Single take</button>
            <button class="tab" data-mode="batch" role="tab" aria-selected="false">Batch lines</button>
          </div>
          <span id="char-count" class="muted">0 characters</span>
        </div>
        <div class="project-actions">
          <button type="button" id="save-project" class="text-button">Save project</button>
          <button type="button" id="open-project" class="text-button">Open project</button>
          <input id="project-file" type="file" accept=".json,application/json" hidden />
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
            <label id="model-label" for="model-trigger">MODEL</label>
            <div class="select-wrap voice-picker model-picker"><select id="model" hidden>
              <option value="kokoro">Kokoro 82M</option>
              <option value="piper">Piper British English</option>
              <option value="supertonic">Supertonic 2</option>
              <optgroup label="Cloud">
                <option value="google">Google AI Studio (Gemini TTS)</option>
              </optgroup>
              <optgroup label="Indic languages">
                ${Object.entries(indicModels).map(([locale, { name }]) => `<option value="${locale}">${name}</option>`).join('')}
              </optgroup>
            </select>
              <button type="button" id="model-trigger" class="voice-picker-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="model-list" aria-labelledby="model-label model-selection"><span id="model-selection"></span></button>
              <div id="model-list" class="voice-picker-list" role="listbox" aria-labelledby="model-label" hidden></div>
            </div>
            <div id="model-caption" class="control-caption"></div>
          </div>
          <div class="control-block voice-block">
            <label id="voice-label" for="voice-trigger">VOICE</label>
            <div class="select-wrap voice-picker">
              <span class="voice-dot" aria-hidden="true">●</span>
              <select id="voice" hidden></select>
              <button type="button" id="voice-trigger" class="voice-picker-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="voice-list" aria-labelledby="voice-label voice-selection"><span id="voice-selection"></span></button>
              <div id="voice-list" class="voice-picker-list" role="listbox" aria-labelledby="voice-label" hidden></div>
            </div>

            <div id="voice-caption" class="control-caption">British English · Female</div>
          </div>
          <div class="control-block speed-block">
            <div class="label-line"><label for="speed">SPEED</label><span id="speed-value" class="value-chip">1.00×</span></div>
            <input id="speed" type="range" min="0.75" max="1.25" step="0.05" value="1" aria-describedby="speed-caption" />
            <div id="speed-caption" class="range-labels"><span>Slower</span><span>Faster</span></div>
          </div>
          <div class="control-block format-block">
            <label for="output-type">OUTPUT FORMAT</label>
            <div class="select-wrap">
              <select id="output-type"><option value="wav">WAV</option><option value="mp3">MP3</option></select>
            </div>
            <div id="mp3-quality-block" class="control-block hidden">
              <label for="mp3-bitrate">MP3 QUALITY</label>
              <div class="select-wrap">
                <select id="mp3-bitrate">
                  <option value="64">64 kb/s</option>
                  <option value="96">96 kb/s</option>
                  <option value="128" selected>128 kb/s</option>
                  <option value="192">192 kb/s</option>
                  <option value="256">256 kb/s</option>
                  <option value="320">320 kb/s</option>
                </select>
              </div>
            </div>
            <div id="output-format" class="control-caption">WAV · 24 kHz mono</div>
          </div>
        </div>

        <section id="google-controls" class="google-controls hidden" aria-label="Google AI Studio settings">
          <p class="control-caption">Gemini detects the language from your text. Google receives the script when you generate speech.</p>
          <div class="google-fields">
            <label>Find a voice or locale <input id="google-search" type="search" placeholder="Voice, accent, or locale"></label>
            <label>Delivery prompt <input id="google-style" type="text" maxlength="600" placeholder="Warm and conversational"></label>
            <label>Speaker B
              <select id="google-second-voice">
                <option value="">Off (one voice)</option>
                ${studioVoices.map(({ id, name }) => `<option value="${id}">${name}</option>`).join('')}
              </select>
            </label>
          </div>
          <p id="google-dialogue-help" class="control-caption hidden">Use Single take and choose a built-in voice for A. Start each line with <code>A:</code> or <code>B:</code>. Add an optional style before the colon, as in <code>A [whispering]: Hello.</code> Use <code>&lt;short pause&gt;</code> or <code>&lt;long pause&gt;</code> for silence within dialogue.</p>
          <details class="google-samples">
            <summary>Gemini TTS samples</summary>
            <div class="google-sample-tabs" role="tablist" aria-label="Gemini TTS samples">
              ${Object.entries(googleSamples).map(([id, { label }], index) => `
                <button type="button" id="google-sample-${id}" role="tab" data-sample="${id}"
                  aria-controls="google-sample-panel" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}">${label}</button>
              `).join('')}
            </div>
            <div id="google-sample-panel" role="tabpanel" aria-labelledby="google-sample-style">
              <p id="google-sample-hint" class="control-caption"></p>
              <pre id="google-sample-script"></pre>
              <button id="google-load-sample" type="button" class="folder-button">Replace script with sample</button>
            </div>
          </details>
          <form id="google-connect">
            <a href="https://aistudio.google.com/api-keys" target="_blank" rel="noopener noreferrer">Sign in to Google AI Studio to get your API key</a>
            <div class="google-fields">
              <label>Gemini API key <input id="google-key" type="password" autocomplete="off" required></label>
              <button class="folder-button" type="submit">Connect</button>
            </div>
          </form>
          <button id="google-disconnect" class="folder-button hidden" type="button">Disconnect Google key</button>
          <p id="google-status" class="control-caption" role="status"></p>
        </section>

        <details class="advanced">
          <summary>Advanced voice controls</summary>
          <div class="advanced-grid">
            <div class="control-block hidden" id="language-block">
              <label for="language">LANGUAGE</label>
              <div class="select-wrap"><select id="language"><option value="en">English</option><option value="ko">Korean</option><option value="es">Spanish</option><option value="pt">Portuguese</option><option value="fr">French</option></select></div>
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
            <div class="control-block">
              <label for="export-rate">WAV SAMPLE RATE</label>
              <div class="select-wrap"><select id="export-rate"><option value="0">Voice default</option><option value="16000">16 kHz</option><option value="24000">24 kHz</option><option value="44100">44.1 kHz</option><option value="48000">48 kHz</option></select></div>
            </div>
            <label class="toggle-control"><input id="trim-silence" type="checkbox" /><span>Trim leading and trailing silence</span></label>
          </div>
        </details>
        <details class="advanced">
          <summary>Pronunciation dictionary</summary>
          <label for="dictionary" class="control-caption dictionary-label">One replacement per line. Example: TTS = tee tee ess</label>
          <textarea id="dictionary" maxlength="10000" rows="3" spellcheck="false"></textarea>
        </details>

        <div class="cache-bar" aria-label="Cache and storage">
          <div class="cache-copy">
            <strong>Cache &amp; storage</strong>
            <p id="cache-summary" class="control-caption">Checking cached models and temporary audio…</p>
          </div>
          <div class="cache-actions">
            <button id="view-cache" type="button" class="cache-view-button">View details</button>
            <button id="clear-cache" type="button" class="cache-clear-button">Force clear cache</button>
          </div>
        </div>

        <dialog id="cache-dialog" class="cache-dialog" aria-labelledby="cache-dialog-title">
          <div class="cache-dialog-head">
            <div>
              <div class="eyebrow">LOCAL STORAGE INSPECTOR</div>
              <h2 id="cache-dialog-title">Cache details</h2>
            </div>
            <button id="cache-dialog-close" type="button" class="text-button" aria-label="Close cache details">Close ✕</button>
          </div>
          <div id="cache-dialog-body" class="cache-dialog-body">
            <p class="control-caption">Loading cache details…</p>
          </div>
          <div class="cache-dialog-foot">
            <button id="cache-dialog-refresh" type="button" class="cache-view-button">Refresh</button>
            <button id="cache-dialog-clear" type="button" class="cache-clear-button">Force clear cache</button>
          </div>
        </dialog>

        <div class="action-row">
          <button id="choose-folder" class="folder-button"><span>▣</span><span id="folder-label">Choose output folder</span></button>
          <button id="generate" class="generate-button"><span class="generate-icon">✦</span><span id="generate-label">Generate speech</span><span class="button-arrow">↗</span></button>
        </div>
        <div id="progress-area" class="progress-area hidden"><div class="progress-track"><div id="progress-bar"></div></div><div id="status-line" role="status">Preparing the speech model…</div></div>
      </section>

      <section id="batch-review" class="result-card hidden">
        <div class="result-top"><h2>Batch review</h2><button type="button" id="export-approved" class="download-button" disabled>Export approved ZIP</button></div>
        <p class="control-caption">Generate missing clips, or regenerate one line after editing its voice, speed, or pauses.</p>
        <div id="batch-rows"></div>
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

      <section class="footnote"><span class="lock-icon">⌑</span><span>Local engines synthesize speech in your browser. Google AI Studio uses an online connection.</span></section>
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
const syncVoicePicker = createSelectPicker(voiceSelect, $('#voice-trigger'), $('#voice-list'));
const modelSelect = $('#model');
const syncModelPicker = createSelectPicker(modelSelect, $('#model-trigger'), $('#model-list'));
const speedInput = $('#speed');
for (const select of document.querySelectorAll('select:not([hidden])')) enhanceSelect(select);

function getVoiceCatalog(model) {
  if (model === 'google') {
    const catalog = new Map(googleVoices.map((voice) => [voice.id, voice]));
    for (const [id, voice] of savedGoogleVoices) {
      if (!catalog.has(id)) catalog.set(id, voice);
    }
    return [...catalog.values()];
  }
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
  syncVoicePicker();
  syncModelPicker();
  const model = modelSelect.value;
  const voice = getVoiceCatalog(model).find((item) => item.id === voiceSelect.value);
  $('#voice-caption').textContent = [voice.locale, voice.accent, voice.kind].filter(Boolean).join(' · ');
  const { format, bitrate } = exportOptions();
  $('#mp3-quality-block').classList.toggle('hidden', format !== 'mp3');
  $('#output-format').textContent = format === 'mp3'
    ? `MP3 · ${bitrate} kb/s mono`
    : `WAV · ${(Number($('#export-rate').value) || getSampleRate(model, voice.id)) / 1000} kHz mono`;
  $('#download span').textContent = `Download ${format.toUpperCase()}`;
  if (currentTake) $('#result-title').textContent = `${currentTake.name}.${format}`;
  const isMms = Boolean(indicModels[model] && voice.id === 'default');
  const hasVariation = model === 'piper' || Boolean(indicModels[model] && !isMms);
  $('#variation-block').classList.toggle('hidden', !hasVariation);
  $('#rhythm-block').classList.toggle('hidden', !hasVariation);
  speedInput.disabled = isMms || model === 'google';
  $('#speed-caption').innerHTML = isMms ? 'This voice uses a fixed speaking pace.'
    : model === 'google' ? 'Describe pacing in the delivery prompt.' : '<span>Slower</span><span>Faster</span>';
  speedInput.dispatchEvent(new Event('input'));
  if (isMms) $('#speed-value').textContent = 'Fixed';
  if (model === 'google') $('#speed-value').textContent = 'Prompt';
}

function updateModelControls() {
  const model = modelSelect.value;
  const isSupertonic = model === 'supertonic';
  const isGoogle = model === 'google';
  $('#synthesis-location').textContent = isGoogle ? 'GOOGLE AI STUDIO' : 'ON-DEVICE SYNTHESIS';
  const indic = indicModels[model];
  const catalog = getVoiceCatalog(model);
  const description = { supertonic: 'Five languages', piper: 'British English', kokoro: 'British and American English', google: 'Gemini 3.8 Flash TTS' };
  const selected = catalog.find(({ id }) => id === selectedVoices[model]) ?? catalog[0];
  const query = $('#google-search').value.trim().toLowerCase();
  const visible = isGoogle && query ? catalog.filter((voice) => voice.id === selected.id
    || [voice.name, voice.id, voice.locale, voice.accent].join(' ').toLowerCase().includes(query)) : catalog;
  voiceSelect.replaceChildren(...visible.map((voice) => new Option(
    [voice.name, isSupertonic ? voice.kind : (model === 'kokoro' ? voice.accent : voice.locale), voice.featured ? 'Recommended' : ''].filter(Boolean).join(' · '),
    voice.id,
  )));
  voiceSelect.value = selected.id;
  $('#model-caption').textContent = indic ? `Enter text in ${indic.name}` : `${description[model]} · ${catalog.length} voices`;
  $('#language-block').classList.toggle('hidden', !isSupertonic);
  $('#google-controls').classList.toggle('hidden', !isGoogle);
  updateDialogueControls();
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
textArea.addEventListener('input', () => {
  updateCount();
  if (state.mode === 'batch' && !state.busy) refreshBatch();
});

document.querySelectorAll('.tab').forEach((tab) => tab.addEventListener('click', () => {
  if (state.busy) return;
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
  refreshBatch();
}));

$('#clear-text').addEventListener('click', () => {
  if (state.busy) return;
  textArea.value = '';
  updateCount();
  refreshBatch();
  textArea.focus();
});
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
modelSelect.addEventListener('change', () => {
  updateModelControls();
  if (modelSelect.value === 'google' && !googleConnected) updateGoogleConnection('voices');
});
voiceSelect.addEventListener('change', () => {
  selectedVoices[modelSelect.value] = voiceSelect.value;
  updateVoiceCaption();
});
updateModelControls();
for (const id of ['export-rate', 'output-type', 'mp3-bitrate']) {
  $(`#${id}`).addEventListener('change', updateVoiceCaption);
}

function exportOptions() {
  return { format: $('#output-type').value, bitrate: Number($('#mp3-bitrate').value) };
}

async function exportBlob(wav, { format, bitrate }) {
  return format === 'mp3' ? encodeMp3(wav, bitrate) : wav;
}

async function updateGoogleConnection(action, body) {
  const status = $('#google-status');
  const connect = $('#google-connect');
  const disconnect = $('#google-disconnect');
  const submit = connect.querySelector('button');
  if (submit.disabled) return;
  submit.disabled = disconnect.disabled = true;
  status.textContent = 'Checking the Google voice catalog…';
  try {
    const { connected, voices: catalog } = await (await googleRequest(action, body)).json();
    googleConnected = connected;
    const byId = new Map([...studioVoices, ...catalog].map((voice) => [voice.id, voice]));
    googleVoices = [...byId.values()];
    connect.classList.toggle('hidden', connected);
    disconnect.classList.toggle('hidden', !connected);
    status.textContent = connected ? `Connected · ${googleVoices.length} voices` : 'Connect your Gemini API key to load the full voice catalog.';
    if (modelSelect.value === 'google') {
      updateModelControls();
      if (state.mode === 'batch') renderBatch();
    }
  } catch (error) {
    status.textContent = error.message;
  } finally {
    submit.disabled = disconnect.disabled = false;
  }
}

$('#google-connect').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = $('#google-key');
  updateGoogleConnection('connect', { key: input.value.trim() });
  input.value = '';
});
$('#google-disconnect').addEventListener('click', () => updateGoogleConnection('disconnect', {}));
$('#google-search').addEventListener('input', updateModelControls);
const secondVoiceSelect = $('#google-second-voice');
function updateDialogueControls() {
  const dialogue = modelSelect.value === 'google' && Boolean($('#google-second-voice').value);
  $('#google-dialogue-help').classList.toggle('hidden', !dialogue);
  $('#pause').disabled = dialogue;
  $('#pause-caption').textContent = dialogue
    ? 'Use inline pause cues in Google dialogue.'
    : 'Adds silence between sentences within each take.';
}
secondVoiceSelect.addEventListener('change', updateDialogueControls);

const sampleTabs = [...document.querySelectorAll('.google-sample-tabs [role="tab"]')];
let activeSample;
function showGoogleSample(tab) {
  activeSample = googleSamples[tab.dataset.sample];
  for (const sampleTab of sampleTabs) {
    sampleTab.setAttribute('aria-selected', String(sampleTab === tab));
    sampleTab.tabIndex = sampleTab === tab ? 0 : -1;
  }
  $('#google-sample-panel').setAttribute('aria-labelledby', tab.id);
  $('#google-sample-hint').textContent = activeSample.hint;
  $('#google-sample-script').textContent = [activeSample.style, activeSample.script].filter(Boolean).join('\n\n');
}
sampleTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => showGoogleSample(tab));
  tab.addEventListener('keydown', (event) => {
    const next = {
      ArrowLeft: (index + sampleTabs.length - 1) % sampleTabs.length,
      ArrowRight: (index + 1) % sampleTabs.length,
      Home: 0,
      End: sampleTabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    showGoogleSample(sampleTabs[next]);
    sampleTabs[next].focus();
  });
});
showGoogleSample(sampleTabs[0]);
$('#google-load-sample').addEventListener('click', () => {
  if (state.busy) return;
  $('.tab[data-mode="single"]').click();
  selectedVoices.google = activeSample.voice;
  $('#google-search').value = '';
  $('#google-style').value = activeSample.style;
  secondVoiceSelect.value = activeSample.secondVoice ?? '';
  secondVoiceSelect.dispatchEvent(new Event('change'));
  $('#pause').value = '0';
  $('#pause').dispatchEvent(new Event('input'));
  updateModelControls();
  textArea.value = activeSample.script;
  textArea.dispatchEvent(new Event('input'));
  textArea.focus();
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

async function loadModel({ model, voice }) {
  if (model === 'google') {
    if (!googleConnected) throw new Error('Connect your Google AI Studio API key first.');
    return generateGoogleSpeech;
  }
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
    const chunks = model === 'kokoro' || model === 'google' ? [sentence] : splitLongText(sentence, language);
    for (const chunk of chunks) {
      let audio;
      if (supertonic) {
        audio = await engine(`<${language}>${chunk}</${language}>`, { speaker_embeddings: embedding, num_inference_steps: quality, speed });
      } else if (indic) {
        audio = voice === 'default' ? await engine(chunk) : await generateNinada(chunk, engine, settings);
      } else if (model === 'piper') {
        audio = await generatePiper(chunk, engine, settings);
      } else if (model === 'google') {
        audio = await engine(chunk, settings);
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
  const pace = settings.model === 'google' ? 'Gemini TTS'
    : settings.voice === 'default' ? 'Fixed pace' : `${settings.speed.toFixed(2)}×`;
  const cast = settings.secondVoice ? `${voice.name} + ${settings.secondVoice}` : voice.name;
  const description = settings.secondVoice ? `${cast} · ${pace}` : `${cast} · ${pace} · ${settings.pause} ms extra sentence pause`;
  currentTake = { blob, description, name: label.replace(/\.wav$/i, '') };
  $('#take-details').textContent = description;
  state.currentUrl = URL.createObjectURL(blob);
  player.src = state.currentUrl;
  $('#result-title').textContent = `${currentTake.name}.${exportOptions().format}`;
  result.classList.remove('hidden');
  result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function readSettings() {
  const model = modelSelect.value;
  const secondVoice = model === 'google' ? secondVoiceSelect.value : '';
  return {
    model,
    voice: voiceSelect.value,
    speed: Number(speedInput.value),
    language: model === 'google' ? undefined : model === 'supertonic' ? $('#language').value : indicModels[model] ? model : 'en',
    googleStyle: $('#google-style').value.trim(),
    secondVoice,
    variation: Number($('#variation').value) / 100,
    rhythm: Number($('#rhythm').value) / 100,
    quality: Number($('#quality').value),
    pause: secondVoice ? 0 : Number($('#pause').value),
    presence: Number($('#presence').value),
    normalize: $('#normalize').checked,
    exportRate: Number($('#export-rate').value),
    trim: $('#trim-silence').checked,
  };
}

let batchRows = [];

function keyedBatchLines() {
  const occurrences = new Map();
  return parseLines().map((line) => {
    const identity = JSON.stringify([line.name, line.text]);
    const count = occurrences.get(identity) ?? 0;
    occurrences.set(identity, count + 1);
    return { ...line, key: JSON.stringify([identity, count]) };
  });
}

function refreshBatch() {
  const active = state.mode === 'batch';
  $('#batch-review').classList.toggle('hidden', !active);
  if (!active) return;
  const oldRows = new Map(batchRows.map((row) => [row.key, row]));
  batchRows = keyedBatchLines().map((line) => {
    const existing = oldRows.get(line.key);
    oldRows.delete(line.key);
    return existing ?? { ...line, overrides: {} };
  });
  for (const row of oldRows.values()) if (row.url) URL.revokeObjectURL(row.url);
  renderBatch();
}

function renderBatch() {
  const model = modelSelect.value;
  const catalog = getVoiceCatalog(model);
  $('#export-approved').disabled = state.busy || !batchRows.some((row) => row.approved);
  $('#batch-rows').replaceChildren(...batchRows.map((row) => {
    const card = document.createElement('article');
    card.className = 'batch-row';
    card.innerHTML = `<strong></strong><p class="batch-script"></p>
      <div class="batch-options"><label>Voice <select><option value="">Use studio voice</option></select></label>
      <label>Speed <input type="number" step="0.05" placeholder="Default"></label>
      <label>Sentence pause (ms) <input type="number" min="0" max="1000" step="1" placeholder="Default"></label></div>
      <audio aria-label="Batch clip" controls hidden></audio>
      <div class="take-actions"><label><input type="checkbox"> Approved</label><button type="button" class="folder-button">Generate line</button></div>`;
    card.querySelector('strong').textContent = row.name;
    card.querySelector('.batch-script').textContent = row.text;
    const voice = card.querySelector('select');
    voice.append(...catalog.map((option) => new Option(option.name, option.id)));
    voice.value = catalog.some(({ id }) => id === row.overrides.voice) ? row.overrides.voice : '';
    const [speed, pause, approve] = card.querySelectorAll('input');
    speed.min = model === 'supertonic' ? '0.8' : '0.75';
    speed.max = model === 'supertonic' ? '1.2' : '1.25';
    speed.value = row.overrides.speed ?? '';
    pause.value = row.overrides.pause ?? '';
    const updateSpeed = () => { speed.disabled = state.busy || model === 'google' || (voice.value || voiceSelect.value) === 'default'; };
    updateSpeed();
    for (const [key, field] of [['voice', voice], ['speed', speed], ['pause', pause]]) {
      field.addEventListener('change', () => {
        if (!field.checkValidity()) { field.reportValidity(); return; }
        row.overrides[key] = field.value === '' ? undefined : key === 'voice' ? field.value : field.valueAsNumber;
        row.dirty = Boolean(row.blob);
        row.approved = false;
        approve.checked = false;
        approve.disabled = true;
        $('#export-approved').disabled = !batchRows.some((item) => item.approved);
        updateSpeed();
      });
    }
    voice.disabled = pause.disabled = state.busy;
    approve.checked = Boolean(row.approved);
    approve.disabled = state.busy || !row.blob || row.dirty;
    approve.addEventListener('change', () => {
      row.approved = approve.checked;
      $('#export-approved').disabled = !batchRows.some((item) => item.approved);
    });
    const player = card.querySelector('audio');
    if (row.url) {
      player.src = row.url;
      player.hidden = false;
    }
    const button = card.querySelector('button');
    button.disabled = state.busy;
    if (row.blob) button.textContent = 'Regenerate line';
    button.addEventListener('click', () => generateTakes([row], true));
    enhanceSelect(voice);
    return card;
  }));
}

function setBusy(busy) {
  state.busy = busy;
  generateButton.disabled = busy;
  textArea.readOnly = busy;
  $('#open-project').disabled = busy;
  $('#clear-cache').disabled = busy;
  $('#cache-dialog-clear').disabled = busy;
  modelSelect.disabled = busy;
  syncModelPicker();
  $('#google-disconnect').disabled = busy;
  $('#google-load-sample').disabled = busy;
  if (state.mode === 'batch') renderBatch();
}

async function disposeLoadedMemory() {
  for (const [loadedKey, loadedEngine] of engines) {
    try {
      if (typeof loadedEngine?.dispose === 'function') await loadedEngine.dispose();
      else if (typeof loadedEngine?.model?.dispose === 'function') await loadedEngine.model.dispose();
    } catch {
      // Continue releasing remaining models.
    }
    engines.delete(loadedKey);
  }
  try {
    await clearPiperCache();
  } catch {
    // Ignore release errors during forced cleanup.
  }
  speakerEmbeddings.clear();
  clearReference();
  if (state.currentUrl) URL.revokeObjectURL(state.currentUrl);
  state.currentUrl = null;
  currentTake = null;
  player.removeAttribute('src');
  player.load();
  result.classList.add('hidden');
  for (const row of batchRows) {
    if (row.url) URL.revokeObjectURL(row.url);
    delete row.url;
    delete row.blob;
    row.approved = false;
    row.dirty = false;
  }
  if (state.mode === 'batch') renderBatch();
}

async function refreshCacheSummary() {
  const summary = $('#cache-summary');
  if (!summary) return;
  try {
    const info = await inspectCaches();
    const parts = [];
    if (info.cacheNames.length > 0) {
      const sizeText = info.browserUsageBytes > 0 ? `, ${formatBytes(info.browserUsageBytes)}` : '';
      parts.push(`Browser cache: ${info.cacheNames.length} store${info.cacheNames.length === 1 ? '' : 's'} (${info.cacheEntries} file${info.cacheEntries === 1 ? '' : 's'}${sizeText})`);
    } else if (info.browserUsageBytes > 0) {
      parts.push(`Browser storage: ${formatBytes(info.browserUsageBytes)}`);
    } else {
      parts.push('Browser model cache: empty');
    }
    if (info.indexedDbCount > 0) parts.push(`${info.indexedDbCount} IndexedDB database${info.indexedDbCount === 1 ? '' : 's'}`);
    if (info.localDisk?.available) {
      parts.push(info.localDisk.exists
        ? `Local folder: ${formatBytes(info.localDisk.bytes)} (${info.localDisk.files} file${info.localDisk.files === 1 ? '' : 's'} in ${info.localDisk.path})`
        : `Local folder: clean`);
    }
    const activePiper = getActivePiperVoice();
    const memCount = engines.size + (activePiper ? 1 : 0) + speakerEmbeddings.size + (currentTake ? 1 : 0) + batchRows.filter((row) => row.blob).length;
    if (memCount > 0) parts.push(`In memory: ${memCount} loaded item${memCount === 1 ? '' : 's'}`);
    summary.textContent = `${parts.join(' · ')}. Exported WAVs are never deleted.`;
  } catch {
    summary.textContent = 'Clears cached models, temporary audio, and legacy local cache files. Exported WAVs are never deleted.';
  }
}

function makeCacheSection(title, meta, contentNode) {
  const section = document.createElement('section');
  section.className = 'cache-section';
  const head = document.createElement('div');
  head.className = 'cache-section-head';
  const heading = document.createElement('h3');
  heading.textContent = title;
  const badge = document.createElement('span');
  badge.className = 'cache-meta';
  badge.textContent = meta;
  head.append(heading, badge);
  section.append(head, contentNode);
  return section;
}

function makeCacheList(rows) {
  const list = document.createElement('ul');
  list.className = 'cache-list';
  for (const row of rows) {
    const item = document.createElement('li');
    const name = document.createElement('span');
    name.className = 'cache-item-name';
    name.textContent = row.label;
    if (row.title) name.title = row.title;
    const detail = document.createElement('span');
    detail.className = 'cache-item-size';
    detail.textContent = row.meta;
    item.append(name, detail);
    list.append(item);
  }
  return list;
}

function makeEmptyNote(text) {
  const p = document.createElement('p');
  p.className = 'control-caption cache-empty';
  p.textContent = text;
  return p;
}

async function renderCacheDetailsDialog() {
  const body = $('#cache-dialog-body');
  const refreshBtn = $('#cache-dialog-refresh');
  refreshBtn.disabled = true;
  body.replaceChildren(makeEmptyNote('Scanning browser caches, memory, and local cache folder…'));
  try {
    const details = await getCacheDetails();
    const nodes = [];

    const overview = document.createElement('div');
    overview.className = 'cache-overview';
    const browserTotal = details.browserUsageBytes > 0
      ? `${formatBytes(details.browserUsageBytes)}${details.browserQuotaBytes > 0 ? ` / ${formatBytes(details.browserQuotaBytes)}` : ''}`
      : '0 B';
    const localTotal = details.localDisk?.available
      ? (details.localDisk.exists ? `${formatBytes(details.localDisk.bytes)} (${details.localDisk.files} files)` : 'Clean')
      : 'Unavailable (static mode)';
    const activePiper = getActivePiperVoice();
    const batchBlobs = batchRows.filter((row) => row.blob);
    const memTotal = engines.size + (activePiper ? 1 : 0) + speakerEmbeddings.size + (currentTake ? 1 : 0) + batchBlobs.length;
    for (const [label, value] of [
      ['Browser storage', browserTotal],
      ['Local disk cache', localTotal],
      ['In-memory items', String(memTotal)],
    ]) {
      const stat = document.createElement('div');
      stat.className = 'cache-stat';
      const statLabel = document.createElement('span');
      statLabel.className = 'cache-stat-label';
      statLabel.textContent = label;
      const statValue = document.createElement('strong');
      statValue.textContent = value;
      stat.append(statLabel, statValue);
      overview.append(stat);
    }
    nodes.push(overview);

    const memRows = [];
    for (const key of engines.keys()) {
      memRows.push({ label: `Loaded model: ${key}`, meta: 'RAM' });
    }
    if (activePiper) {
      memRows.push({ label: `Loaded Piper voice: ${activePiper}`, meta: 'RAM' });
    }
    for (const voice of speakerEmbeddings.keys()) {
      memRows.push({ label: `Supertonic embedding: ${voice}`, meta: 'RAM' });
    }
    if (currentTake?.blob) {
      memRows.push({ label: 'Current single take', meta: formatBytes(currentTake.blob.size) });
    }
    if (referencePlayer.src) {
      memRows.push({ label: 'Pinned reference take', meta: 'RAM' });
    }
    for (const row of batchBlobs) {
      memRows.push({ label: `Batch clip: ${row.name}.wav`, meta: formatBytes(row.blob.size) });
    }
    nodes.push(makeCacheSection(
      'In-memory session',
      `${memRows.length} item${memRows.length === 1 ? '' : 's'}`,
      memRows.length ? makeCacheList(memRows) : makeEmptyNote('No models or generated clips are currently loaded in memory.'),
    ));

    if (details.buckets.length === 0) {
      nodes.push(makeCacheSection(
        'Browser Cache Storage',
        '0 stores',
        makeEmptyNote('No browser Cache Storage buckets found for this origin.'),
      ));
    } else {
      for (const bucket of details.buckets) {
        const sizeLabel = bucket.bytes > 0
          ? `${formatBytes(bucket.bytes)}${bucket.hasUnknownSizes ? '+' : ''}`
          : (bucket.count > 0 ? 'size not reported' : '0 B');
        const rows = bucket.entries.map((entry) => ({
          label: entry.label,
          title: entry.url,
          meta: entry.bytes !== null ? formatBytes(entry.bytes) : (entry.contentType || 'Cached'),
        }));
        nodes.push(makeCacheSection(
          `Browser cache · ${bucket.name}`,
          `${bucket.count} file${bucket.count === 1 ? '' : 's'} · ${sizeLabel}`,
          rows.length ? makeCacheList(rows) : makeEmptyNote('This cache store is empty.'),
        ));
      }
    }

    if (details.localDisk?.available) {
      const entries = details.localDisk.entries ?? [];
      const rows = entries.map((entry) => {
        const date = entry.modified ? new Date(entry.modified).toLocaleDateString() : '';
        return {
          label: entry.path,
          title: `${details.localDisk.path}/${entry.path}`,
          meta: date ? `${formatBytes(entry.bytes)} · ${date}` : formatBytes(entry.bytes),
        };
      });
      nodes.push(makeCacheSection(
        `Local disk folder · ${details.localDisk.path}`,
        details.localDisk.exists ? `${details.localDisk.files} file${details.localDisk.files === 1 ? '' : 's'} · ${formatBytes(details.localDisk.bytes)}` : 'Clean',
        rows.length ? makeCacheList(rows) : makeEmptyNote('The legacy local cache folder does not exist or is empty.'),
      ));
    } else {
      nodes.push(makeCacheSection(
        'Local disk folder',
        'Not connected',
        makeEmptyNote('Run the app with Start-LocalTTSStudio.bat, npm run dev, or npm run preview to inspect node_modules/.cache/localtts.'),
      ));
    }

    const otherRows = [
      ...details.indexedDatabases.map((name) => ({ label: `IndexedDB: ${name}`, meta: 'DB' })),
      ...details.localStorageItems.map((item) => ({ label: `localStorage: ${item.key}`, meta: formatBytes(item.bytes) })),
      ...details.sessionStorageItems.map((item) => ({ label: `sessionStorage: ${item.key}`, meta: formatBytes(item.bytes) })),
    ];
    if (otherRows.length > 0) {
      nodes.push(makeCacheSection('Other browser storage', `${otherRows.length} item${otherRows.length === 1 ? '' : 's'}`, makeCacheList(otherRows)));
    }

    const footnote = makeEmptyNote(
      'Exported WAV, ZIP, and project .json files are never listed or deleted. Browser HTTP cache entries for Piper and original Malayalam MMS cannot be enumerated by web apps.',
    );
    nodes.push(footnote);

    body.replaceChildren(...nodes);
  } catch (error) {
    body.replaceChildren(makeEmptyNote(`Could not inspect caches: ${error.message}`));
  } finally {
    refreshBtn.disabled = false;
  }
}

const cacheDialog = $('#cache-dialog');
$('#view-cache').addEventListener('click', () => {
  if (!cacheDialog.open) cacheDialog.showModal();
  renderCacheDetailsDialog();
});
$('#cache-dialog-close').addEventListener('click', () => cacheDialog.close());
$('#cache-dialog-refresh').addEventListener('click', renderCacheDetailsDialog);
cacheDialog.addEventListener('click', (event) => {
  if (event.target === cacheDialog) cacheDialog.close();
});
$('#cache-dialog-clear').addEventListener('click', () => $('#clear-cache').click());

$('#clear-cache').addEventListener('click', async () => {
  if (state.busy) return;
  const confirmed = window.confirm(
    'Force clear all Local TTS Studio caches?\n\n'
    + 'This will remove:\n'
    + '• Downloaded browser model caches (Kokoro, Supertonic, Ninada, MMS)\n'
    + '• Loaded models and unexported audio/batch clips in memory\n'
    + '• Legacy local disk cache (node_modules/.cache/localtts) if present\n\n'
    + 'Your saved WAV, ZIP, and project files will NOT be deleted.',
  );
  if (!confirmed) return;
  progressArea.classList.remove('hidden');
  progressBar.style.width = '30%';
  setBusy(true);
  setStatus('Force clearing all caches and temporary audio…');
  try {
    const outcome = await clearAllCaches({ disposeMemory: disposeLoadedMemory });
    progressBar.style.width = '100%';
    const cleared = [];
    if (outcome.deletedCaches > 0) cleared.push(`${outcome.deletedCaches} browser cache store${outcome.deletedCaches === 1 ? '' : 's'}`);
    if (outcome.deletedDatabases > 0) cleared.push(`${outcome.deletedDatabases} IndexedDB database${outcome.deletedDatabases === 1 ? '' : 's'}`);
    if (outcome.clearedStorageKeys > 0) cleared.push(`${outcome.clearedStorageKeys} storage key${outcome.clearedStorageKeys === 1 ? '' : 's'}`);
    if (outcome.localDiskResult.removedFiles > 0) {
      cleared.push(`${formatBytes(outcome.localDiskResult.removedBytes)} from ${outcome.localDiskResult.path || 'node_modules/.cache/localtts'}`);
    }
    if (outcome.errors.length > 0 || outcome.failedCaches > 0) {
      const detail = outcome.errors.join(' ');
      setStatus(`Cache partially cleared. ${detail || `${outcome.failedCaches} browser cache store(s) could not be deleted.`}`, 'warning');
    } else if (cleared.length > 0) {
      setStatus(`Force cleared: ${cleared.join(', ')}, and all in-memory models and audio.`, 'success');
    } else {
      setStatus('Cleared in-memory models and audio. No disk or browser caches remained.', 'success');
    }
  } catch (error) {
    setStatus(`Could not clear cache: ${error.message}`, 'error');
  } finally {
    setBusy(false);
    await refreshCacheSummary();
    if (cacheDialog.open) await renderCacheDetailsDialog();
  }
});

refreshCacheSummary();

async function generateTakes(items, batch) {
  if (state.busy) return;
  progressArea.classList.remove('hidden');
  if (!items.length || !items[0].text) {
    setStatus(batch && batchRows.length ? 'All lines have clips. Use Regenerate line for a retake.' : 'Add some text to speak first.', 'warning');
    return;
  }
  const base = readSettings();
  setBusy(true);
  try {
    if (base.secondVoice && batch) throw new Error('Use Single take for Google dialogue or turn off Speaker B.');
    if (base.secondVoice && !studioVoices.some(({ id }) => id === base.voice)) {
      throw new Error('Select a built-in Google voice for Speaker A, such as Puck or Kore.');
    }
    if (base.secondVoice && /\[pause\s*=/i.test(items[0].text)) {
      throw new Error('Use <short pause> or <long pause> inside Google dialogue.');
    }
    const pronounce = base.secondVoice ? null : pronunciationRules($('#dictionary').value);
    const scripts = items.map(({ text }) => pronounce
      ? parsePauses(text).map((part) => typeof part === 'string' ? pronounce(part) : part) : [text]);
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      const settings = { ...base, ...Object.fromEntries(Object.entries(item.overrides ?? {}).filter(([, value]) => value !== undefined)) };
      if (!getVoiceCatalog(base.model).some(({ id }) => id === settings.voice)) settings.voice = base.voice;
      if (settings.voice === 'default') settings.speed = 1;
      const maxSpeed = base.model === 'supertonic' ? 1.2 : 1.25;
      settings.speed = Math.max(base.model === 'supertonic' ? 0.8 : 0.75, Math.min(maxSpeed, settings.speed));
      const tts = await loadModel(settings);
      setStatus(`Generating ${index + 1} of ${items.length}: ${item.name}…`);
      progressBar.style.width = `${Math.round(15 + ((index + 1) / items.length) * 85)}%`;
      const generated = await synthesizeWithPauses(scripts[index], tts, settings);
      const processed = await processAudio(generated, settings);
      const blob = toWavBlob(await prepareExport(processed, settings));
      if (batch) {
        if (item.url) URL.revokeObjectURL(item.url);
        Object.assign(item, { blob, url: URL.createObjectURL(blob), approved: false, dirty: false });
      } else {
        showSingle(blob, `${item.name}.wav`, settings);
      }
    }
    setStatus(batch ? `Generated ${items.length} clip(s). Review and approve them before exporting.` : 'Speech is ready.', 'success');
  } catch (error) {
    setStatus(error.message || 'Speech generation failed. Check your internet connection for the first model download.', 'error');
  } finally {
    setBusy(false);
    refreshCacheSummary();
  }
}

generateButton.addEventListener('click', () => {
  if (state.mode === 'batch') {
    refreshBatch();
    generateTakes(batchRows.filter((row) => !row.blob || row.dirty), true);
  } else {
    generateTakes([{ name: 'speech', text: textArea.value.trim() }], false);
  }
});

$('#export-approved').addEventListener('click', async () => {
  if (state.busy) return;
  const approved = batchRows.filter((row) => row.approved && row.blob);
  if (!approved.length) return;
  setBusy(true);
  progressArea.classList.remove('hidden');
  try {
    const options = exportOptions();
    const zip = new JSZip();
    const names = new Set();
    for (const row of approved) {
      let name = row.name;
      for (let suffix = 2; names.has(name.toLowerCase()); suffix++) name = `${row.name}-${suffix}`;
      names.add(name.toLowerCase());
      zip.file(`${name}.${options.format}`, await exportBlob(row.blob, options));
    }
    await saveFile('tts-approved.zip', await zip.generateAsync({ type: 'blob' }));
    setStatus(`Exported ${approved.length} approved clip(s).`, 'success');
  } catch (error) {
    setStatus(`Export failed: ${error.message}`, 'error');
  } finally {
    setBusy(false);
  }
});

const projectControls = ['speed', 'language', 'google-style', 'google-second-voice', 'quality', 'variation', 'rhythm', 'pause', 'presence', 'normalize', 'dictionary', 'export-rate', 'trim-silence', 'output-type', 'mp3-bitrate'];
modelSelect.addEventListener('change', () => { if (state.mode === 'batch') renderBatch(); });
voiceSelect.addEventListener('change', () => { if (state.mode === 'batch') renderBatch(); });

$('#save-project').addEventListener('click', async () => {
  progressArea.classList.remove('hidden');
  try {
    const controls = Object.fromEntries(projectControls.map((id) => {
      const field = $(`#${id}`);
      return [id, field.type === 'checkbox' ? field.checked : field.value];
    }));
    const project = {
      version: 1, script: textArea.value, mode: state.mode, model: modelSelect.value, voice: voiceSelect.value,
      controls, lines: batchRows.map(({ key, overrides }) => ({ key, overrides })),
    };
    await saveFile('local-tts-project.json', new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }));
    setStatus('Project saved.', 'success');
  } catch (error) {
    setStatus(`Could not save project: ${error.message}`, 'error');
  }
});

$('#open-project').addEventListener('click', () => $('#project-file').click());
$('#project-file').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file || state.busy) return;
  progressArea.classList.remove('hidden');
  try {
    if (file.size > 1_000_000) throw new Error('The project file is too large.');
    const project = JSON.parse(await file.text());
    if (project?.model === 'google' && !googleConnected) await updateGoogleConnection('voices');
    if (state.busy) return;
    if (project?.version !== 1 || typeof project.script !== 'string' || project.script.length > textArea.maxLength
      || !['single', 'batch'].includes(project.mode) || !Array.from(modelSelect.options).some(({ value }) => value === project.model)
      || (project.model === 'google'
        ? typeof project.voice !== 'string' || !project.voice || project.voice.length > 256
        : !getVoiceCatalog(project.model).some(({ id }) => id === project.voice))
      || !project.controls || !Array.isArray(project.lines)) {
      throw new Error('Choose a valid Local TTS Studio project file.');
    }
    const savedRows = new Map(project.lines.filter((row) => typeof row?.key === 'string' && row?.overrides).map((row) => [row.key, row.overrides]));
    if (project.model === 'google') {
      const savedVoices = new Set([project.voice, ...[...savedRows.values()].map(({ voice }) => voice)]);
      for (const id of savedVoices) {
        if (typeof id === 'string' && id && id.length <= 256 && !googleVoices.some((voice) => voice.id === id)) {
          savedGoogleVoices.set(id, { id, name: id });
        }
      }
    }
    for (const row of batchRows) if (row.url) URL.revokeObjectURL(row.url);
    batchRows = [];
    clearReference();
    if (state.currentUrl) URL.revokeObjectURL(state.currentUrl);
    state.currentUrl = null;
    currentTake = null;
    player.removeAttribute('src');
    player.load();
    result.classList.add('hidden');
    textArea.value = project.script;
    modelSelect.value = project.model;
    selectedVoices[project.model] = project.voice;
    updateModelControls();
    for (const id of projectControls) {
      const field = $(`#${id}`);
      const fallback = { 'output-type': 'wav', 'mp3-bitrate': '128' }[id];
      const value = project.controls[id] ?? fallback ?? (id.startsWith('google-') ? '' : undefined);
      if (field.type === 'checkbox') field.checked = value === true;
      else if (typeof value === 'string') {
        if (field.tagName === 'SELECT' && !Array.from(field.options).some((option) => option.value === value)) continue;
        field.value = field.maxLength >= 0 ? value.slice(0, field.maxLength) : value;
      }
      if (!field.disabled) field.dispatchEvent(new Event('input'));
    }
    // Restore line settings even when the project opens in Single take.
    const catalog = getVoiceCatalog(project.model);
    batchRows = keyedBatchLines().map((line) => {
      const saved = savedRows.get(line.key);
      const overrides = {};
      if (catalog.some(({ id }) => id === saved?.voice)) overrides.voice = saved.voice;
      if (Number.isFinite(saved?.speed) && saved.speed >= 0.75 && saved.speed <= 1.25) overrides.speed = saved.speed;
      if (Number.isInteger(saved?.pause) && saved.pause >= 0 && saved.pause <= 1000) overrides.pause = saved.pause;
      return { ...line, overrides };
    });
    updateVoiceCaption();
    secondVoiceSelect.dispatchEvent(new Event('change'));
    $(`.tab[data-mode="${project.mode}"]`).click();
    setStatus('Project opened. Generate audio to resume review.', 'success');
  } catch (error) {
    setStatus(`Could not open project: ${error.message}`, 'error');
  }
});

downloadButton.addEventListener('click', async () => {
  if (!currentTake || state.busy || downloadButton.disabled) return;
  const take = currentTake;
  const options = exportOptions();
  downloadButton.disabled = true;
  progressArea.classList.remove('hidden');
  try {
    if (options.format === 'mp3') setStatus('Encoding MP3…');
    await saveFile(`${safeName(take.name)}.${options.format}`, await exportBlob(take.blob, options));
    setStatus(`Exported ${options.format.toUpperCase()}.`, 'success');
  } catch (error) {
    setStatus(`Download failed: ${error.message}`, 'error');
  } finally {
    downloadButton.disabled = false;
  }
});
