# Local TTS Studio

**v1.2.5** · Browser-based text-to-speech with local models, optional Google Gemini TTS, and WAV export.

[Setup](#start-the-studio) · [Voices](#pick-a-model) · [Google AI Studio](#google-ai-studio-with-gemini-tts) · [Batch and export](#generate-multiple-clips) · [Cache](#cache-and-storage) · [Help](#troubleshooting) · [Support](#support-the-project)

Local models generate speech in your browser without an account or API key. Use a single script or a list of cues, compare takes, and download individual WAVs or a ZIP of approved clips. Connect Google AI Studio for Gemini's cloud voice catalog, delivery prompts, and two-speaker dialogue.

## Start the studio

### Requirements

- [Node.js](https://nodejs.org/en/download) 20 or newer with npm. Use a supported LTS version for a fresh install.
- A current desktop browser. Chrome or Edge supports the optional output-folder picker where browser permissions allow it.
- Internet access to install dependencies and download each local model or voice on first use. Google AI Studio also needs internet access for voice discovery and generation.

### Windows launcher

1. Download and extract the v1.2.5 source ZIP from [GitHub Releases](https://github.com/romy327/LocalTTSStudio/releases), or clone the repository.
2. Open the extracted project folder and double-click `Start-LocalTTSStudio.bat`. The launcher installs dependencies if they are missing and opens your browser.
3. Keep the launcher window open while you work. If the browser does not open, go to the **Local** URL printed in the window. Vite usually starts at `http://127.0.0.1:5173` and tries another port if 5173 is busy.

### Terminal setup

Use these commands on Windows, macOS, or Linux. If you downloaded the source ZIP, open a terminal in the extracted folder and start with `npm ci`.

```sh
git clone https://github.com/romy327/LocalTTSStudio.git
cd LocalTTSStudio
npm ci
npm run dev
```

Open the **Local** address printed in the terminal. Press **Ctrl+C** in the terminal to stop the server.

### Build and preview

```sh
npm run build
npm run preview
```

Open the URL printed by the preview command. It serves the built files and the local Gemini API routes. Static hosting such as GitHub Pages can serve the frontend, but a static deployment has no local Gemini API.

### Add a Windows desktop shortcut

Double-click `Create-DesktopShortcut.bat` once. Then double-click **Local TTS Studio** on your desktop to start the app. If you move the project folder, run the shortcut creator again from its new location.

## Generate and save a recording

1. Select **Single take** and replace the sample script with your text. The editor accepts up to 5,000 characters.
2. Choose a **Model** and **Voice**. For Supertonic 2, open **Advanced voice controls** and select the language.
3. Set the **Speed** if the model supports it, then click **Generate speech**.
4. Listen in the audio player and click **Download WAV**. To change the delivery, adjust the controls and generate a new take.

In Chrome or Edge, click **Choose output folder** and grant write access to save exports to that folder. Otherwise, exports use your browser’s regular download behavior.

## Pick a model

| Model menu | Voices and languages | WAV sample rate |
| --- | --- | --- |
| **Kokoro 82M** | 28 British and American English voices, including Emma, the default. | 24 kHz |
| **Piper British English** | Alan, Alba, Aru, Jenny Dioco, Northern English, and Southern English. | 22.05 kHz, or 16 kHz for Southern English |
| **Supertonic 2** | 10 voices. Select English, Korean, Spanish, Portuguese, or French under **Advanced voice controls**. | 44.1 kHz |
| **Google AI Studio (Gemini TTS)** | Gemini 3.8 Flash TTS detects the script language automatically. Connect your Gemini API key to browse the built-in voices and the live voice catalog available to your project. | 24 kHz |
| **Malayalam**, **Tamil**, or **Hindi** | Each offers **Ninada Female**, **Ninada Male**, and **Original MMS voice**. | 24 kHz for Ninada, 16 kHz for MMS |

### Google AI Studio with Gemini TTS

LocalTTSStudio uses **Gemini 3.8 Flash TTS** for cloud synthesis. The Google engine supports single-voice narration, two-speaker dialogue, and delivery instructions for mood, pace, pitch, volume, and emphasis. Gemini detects the language from the script. The **Voice** menu includes 30 built-in voices and the live catalog available to your connected project. Voice locale is a search filter for finding a voice or accent. [Google model languages and voice library](https://aistudio.google.com/docs/speech-generation#languages)

#### Connect your Google account

1. Select **Google AI Studio (Gemini TTS)** in the **Model** menu.
2. Open **Sign in to Google AI Studio to get your API key**. Sign in with your Google account and copy a Gemini API key from your project.
3. Paste the key into the studio and click **Connect**. The local server keeps the key in memory until you disconnect or restart the app.
4. Search the voice catalog by name, accent, or locale. Type your script in any [language supported by Gemini 3.8 Flash TTS](https://aistudio.google.com/docs/speech-generation#languages). Use the optional **Delivery prompt** to describe the tone or pace.

The Google engine sends scripts and delivery prompts to Google and uses the connected project's quota and billing. It works with the Windows launcher, `npm run dev`, or `npm run preview` after building. Static hosting does not include the local API.

#### Try the samples in the app

Open **Gemini TTS samples** in the Google panel. Select **Delivery style**, **Two voices**, or **Voice modulation** to preview a script. Click **Replace script with sample** to load its text, suggested voices, and delivery prompt into **Single take**. Click **Generate speech** to hear it and **Download WAV** to save it. Single-voice clips can also use **Batch lines** and approved ZIP export.

#### Direct a single voice

Choose a voice and leave **Speaker B** off. Put your sustained direction in **Delivery prompt** and the words to speak in the script. For example, try `Warm and reassuring, at a measured pace`, `Quiet whisper, low pitch`, or `Energetic, with rising inflection`. The Google engine takes pace instructions from the prompt.

Use punctuation, capital letters, and English angle-bracket cues inside the transcript, including when the spoken text is in another language. Gemini interprets these cues as performance directions, so the exact sound and timing can vary. [Gemini prompting guide](https://aistudio.google.com/docs/speech-generation#prompting-guide)

| Put this in the script | What it cues |
| --- | --- |
| `Wait... did you hear THAT?` | Hesitation and emphasis |
| `<short pause>`, `<long pause>` | A pause interpreted by Gemini |
| `<breath>`, `<gasp>`, `<sigh>`, `<chuckle>` | A vocal sound at that point in the script |
| `[pause=500]` | Exactly 500 ms of inserted silence in a single-voice take |

```text
Wait... <short pause> did you see THAT? <gasp> The lights blinked twice.
<long pause> Okay, take a breath. <breath> One step at a time.
```

#### Write dialogue for two voices

In **Single take**, choose a built-in **Voice** for Speaker A and a second built-in voice in **Speaker B**. Put one turn on each line and include both A and B. For example, use **Puck** for A and **Kore** for B.

```text
A [bright and curious]: Did you hear that? <short pause> It came from the hallway.
B [quiet, low pitch]: I did. Let’s take a look.
A [relieved]: <chuckle> It’s just the cat!
```

The app converts `A:`, `B:`, and optional square-bracket styles into Gemini speaker metadata. The **Delivery prompt** supplies the default style for turns without a bracketed style. Use angle-bracket pause cues in dialogue. Timed pauses, the extra sentence-pause setting, and the pronunciation dictionary apply to the single-voice workflow. Turn off **Speaker B** to return to narration or batch generation. [Gemini multi-speaker syntax](https://aistudio.google.com/docs/speech-generation#multi-speaker-tts)

#### Troubleshoot Gemini TTS

- If the app rejects the key, check the key and project access in Google AI Studio. After restarting the local server, reconnect your key.
- If Google reports a quota limit, check the connected project's usage and billing in AI Studio.
- If a dialogue line fails, check that it starts with `A:`, `B:`, or a marker such as `A [warm]:` and contains spoken text.
- If a line sounds overly stylized, regenerate with a shorter delivery prompt or fewer inline cues.

### Generate Malayalam, Tamil, or Hindi speech

Choose the language in **Model**, select **Ninada Female** or **Ninada Male** in **Voice**, and paste text in that language’s script. These short lines are ready to try.

| Language | Sample text |
| --- | --- |
| Malayalam | നമസ്കാരം. ഇന്ന് നല്ല ദിവസമാണ്. |
| Tamil | வணக்கம். இன்று நல்ல நாள். |
| Hindi | नमस्ते। आज एक अच्छा दिन है। |

Start at **1.00×** speed and generate a take. Open **Advanced voice controls** to adjust voice variation or rhythm variation. You can also choose **Original MMS voice** for the original sound at its fixed pace.

## Adjust the delivery

Set **Speed** in the main controls. Open **Advanced voice controls** for the other settings.

Try the prefilled English voice-over in **Single take**. It uses commas, an ellipsis, a dash, questions, and exclamations to cue different phrasing. Each voice interprets punctuation differently. To compare delivery, generate one take at **1.00×**, then adjust **Speed** or **Extra sentence pause** and generate again. With Piper or Ninada, you can also adjust **Voice variation** and **Rhythm variation**.

| Control | Where it’s available | What it changes |
| --- | --- | --- |
| **Speed** | Kokoro, Piper, and Ninada at 0.75–1.25×. Supertonic 2 at 0.80–1.20×. | Overall speaking pace. Start at 1.00×. |
| **Voice variation** | Piper and Ninada | Lower it from the 100% default for more consistent delivery between takes. |
| **Rhythm variation** | Piper and Ninada | Lower it from the 100% default for steadier syllable timing. |
| **Synthesis steps** | Supertonic 2 | Higher values can improve quality and take longer to generate. Start with the default of 5. |
| **Extra sentence pause** | Single-voice recordings | Adds up to 1 second of silence between sentences within a recording. |
| **Voice presence** | All voices | Boosts upper midrange frequencies to help speech stand out. Start at 0 dB. |
| **Normalize peak level** | All voices | Adjusts the loudest point of each recording to −1 dBFS. |

### Place a timed pause

Insert `[pause=500]` where you want half a second of silence. Use 0 to 5000 milliseconds. Timed pauses work in single-voice takes and batch lines. For Gemini two-speaker dialogue, use `<short pause>` or `<long pause>`.

```text
Three. [pause=400] Two. [pause=400] One. [pause=200] Go, Guardian!
```

### Compare two takes

Generate a take and click **Pin as reference**. Change the voice, speed, or script and generate again. Play either recording to compare them. The reference stays available until you replace or remove it, or reload the page. Use **Download WAV** on the current take to keep a file.

## Generate multiple clips

Select **Batch lines** and enter one recording per line. Add a filename before a vertical bar if you want to name the clip.

```text
DH001 | Guardian, the Archive is under attack.
DH002 | Prepare your Hoverboard.
```

1. Choose the model and default voice. The **Batch review** panel lists the lines from your script.
2. Override the voice, speed, or sentence pause on individual lines as needed. Voice choices come from the selected model. Empty fields use the studio settings.
3. Click **Generate batch** to generate missing clips and lines with edited settings. Use **Regenerate line** to redo one take.
4. Play each clip and check **Approved** when it is ready. Click **Export approved ZIP** to save those clips.

Leave off the filename and vertical bar to get a name such as `line-01.wav`. The export adds a suffix if two approved files would have the same name. Changing a line’s settings clears its approval until you generate and approve a new take.

## Pronunciation, projects, and WAV export

- Open **Pronunciation dictionary** and enter one replacement per line, such as `TTS = tee tee ess`. Replacements match whole words or phrases regardless of case and apply during generation. The editor keeps your original spelling.
- Use **Save project** to download a JSON file containing the script, mode, active voice, controls, dictionary, and batch overrides. Use **Open project** to resume. Save WAV or ZIP files separately to keep generated audio.
- Under **Advanced voice controls**, choose **WAV sample rate** for consistent exports across voices. Enable **Trim leading and trailing silence** to shorten quiet edges. Internal timed pauses stay in place. Set these before generating the clips you intend to export.

## Local voice acting evaluation

Chatterbox Turbo is an English candidate for native vocal events such as laughter and sighs. Resemble AI’s browser demo documents that its Transformers.js port lacks support for those tags, so the browser port would not meet that requirement in this studio. A native local runtime is the candidate for a listening comparison. [Official browser implementation](https://github.com/resemble-ai/transformersjs-chatterbox-demo) · [Native ONNX model card](https://huggingface.co/ResembleAI/chatterbox-turbo-ONNX)

For a comparison, use the same line and intended delivery in both engines. Check whether the target emotion is clear, whether the words stay intelligible, and whether timing is consistent across three takes. Evaluate British English, Malayalam, Tamil, and Hindi separately. Chatterbox Turbo covers English only.

## Cache and storage

Local TTS Studio does **not** automatically save generated voice recordings to a system folder. Audio stays in browser memory until you click **Download WAV** or **Export approved ZIP** (to your browser Downloads folder or your chosen output folder).

To avoid re-downloading large model files on every run, the local engines cache model assets here:

| Location | What is stored |
| --- | --- |
| **Browser Cache Storage** (`transformers-cache`, `kokoro-voices`, `ninada-onnx-*`) | Downloaded model weights, tokenizers, and voice embeddings for Kokoro 82M, Supertonic 2, Ninada, Tamil MMS, and Hindi MMS. |
| **In-memory session (RAM)** | Loaded ONNX/TTS model sessions, Supertonic speaker embeddings, the current take, pinned reference take, and unexported batch clips. |
| **Legacy local disk folder** (`node_modules/.cache/localtts`) | Older local setups may leave downloaded model files in this folder inside the project directory. Current browser synthesis does not write here. |

### View details or force clear all caches from the UI

The **Cache & storage** bar inside the studio card shows detected browser and local cache usage.

- Click **View details** to open a popup listing every item currently cached across in-memory session state, browser Cache Storage buckets (file names and reported sizes), `node_modules/.cache/localtts` (exact paths, sizes, and modified dates when running locally), and any origin `IndexedDB` / `localStorage` / `sessionStorage` entries.
- Click **Force clear cache** (in the bar or inside the popup) and confirm to:

1. Dispose all loaded models and revoke unexported audio/reference/batch clips in memory.
2. Delete every browser Cache Storage bucket for this app's local origin (`transformers-cache`, `kokoro-voices`, `ninada-onnx-*`, and any other cache buckets), plus any origin `localStorage`, `sessionStorage`, or IndexedDB entries.
3. Forcefully delete `node_modules/.cache/localtts` on disk when running through the Windows launcher, `npm run dev`, or `npm run preview`.

> Your exported WAV files, approved ZIP archives, and saved project `.json` files in your Downloads or chosen output folder are **never** deleted by **Force clear cache**.

After clearing, the next time you generate speech with a local voice, the browser will download that model fresh.

> **Browser HTTP cache note:** Piper British English and the original Malayalam MMS model are fetched with standard browser requests, so your browser may also keep a copy in its standard HTTP disk cache, which web pages cannot erase via JavaScript. If you need to purge that too, clear site data for `http://127.0.0.1:5173` (or the port shown in the launcher) in your browser settings.

## Troubleshooting

- **The launcher cannot find Node.js or npm.** Install Node.js, then close and reopen the launcher or terminal. Check with `node --version` and `npm --version`.
- **Dependency installation fails.** From the project folder, run `npm ci` and check the first error. The install needs access to the npm registry and write access to the extracted folder.
- **The studio won’t open.** Check that the launcher window is still open and use the address it shows.
- **A model or voice won’t load.** Check the status message under the Generate button. If this is the first use of the voice, check your internet connection and try again. If a download looks corrupted or stuck, click **Force clear cache** to remove cached model files and retry.
- **The language sounds wrong.** Check the selected model and use the sample text above to test it. For Supertonic 2, check the language under **Advanced voice controls**.
- **Speed is disabled.** The **Original MMS voice** has a fixed pace. Choose a Ninada voice for speed and variation controls. In Gemini, set the pace in **Delivery prompt**.
- **Choose output folder is unavailable.** Use the regular download in your browser.
- **Google AI Studio is unavailable.** Use the launcher, `npm run dev`, or `npm run preview` and open its printed loopback URL. See [Gemini troubleshooting](#troubleshoot-gemini-tts) for key and quota errors.

For reproducible bugs, file a [GitHub issue](https://github.com/romy327/LocalTTSStudio/issues/new) with the app version, operating system, browser, selected model and voice, and a short sample that reproduces the issue. Remove API keys and private script content before posting.

## Privacy

Local speech generation runs in your browser. The initial setup and local-model downloads use external package and model hosts. For Google synthesis, the local server sends the transcript and delivery settings to Google and keeps the Gemini API key in memory for the session. Exported project files contain scripts and settings. WAV and ZIP exports are separate files.

## Support the project

Help support the development and maintenance of Local TTS Studio. [Donate via Razorpay](https://rzp.io/rzp/SKitZ28M).

## Project license

The application source is licensed under [Apache License 2.0](LICENSE). Model weights and voice datasets have separate terms.

### Model licenses

Kokoro weights use Apache 2.0, Supertonic 2 uses OpenRAIL, and Meta’s MMS weights use CC BY-NC 4.0. Piper provides license and dataset details in each voice’s model card. [Kokoro](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) · [Supertonic 2](https://huggingface.co/onnx-community/Supertonic-TTS-2-ONNX) · [Piper British English](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_GB) · [MMS Malayalam](https://huggingface.co/facebook/mms-tts-mal) · [MMS Tamil](https://huggingface.co/facebook/mms-tts-tam) · [MMS Hindi](https://huggingface.co/facebook/mms-tts-hin)

Ninada weights use CC BY 4.0. [Ninada model card and attribution](https://huggingface.co/gnumanth/ninada)
