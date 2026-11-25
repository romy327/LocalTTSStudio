# Local TTS Studio

A local browser-based text-to-speech studio for the Mission 4 project. It uses Kokoro through `kokoro-js`; synthesis happens in the browser on this computer and does not call an ElevenLabs API.

## Start it

1. Install Node.js 20 or newer if it is not already installed.
2. Double-click `Start-LocalTTSStudio.bat`. It installs the app packages if needed and opens the local page.
3. If the browser does not open automatically, visit `http://localhost:5173`.
4. The first generation downloads the Kokoro ONNX model. Later runs use the browser cache.

The first setup needs internet access for npm packages and model files. Speech synthesis itself runs locally in the browser; model files remain cached by the browser.

## Features

- British English voices, including Emma, plus American English options.
- Speed control, browser playback, WAV output, and optional direct-to-folder saving in Chrome/Edge.
- Batch mode accepts one recording per line. Use `DH001 | Spoken line here` to set a filename; batch output is a ZIP of WAV files.
- WebGPU is attempted when available; CPU/WASM is used as fallback.

## Voice and output notes

Kokoro is an open-weight TTS model, not an ElevenLabs clone. It does not provide ElevenLabs-style stability, similarity, or voice cloning controls. Voice outputs are generated locally at 24 kHz mono; preview and check every line before using it in the game.

The Kokoro-82M model card identifies the model weights as Apache-2.0. Check the license for any voice assets and dependencies included in a redistributed build.
