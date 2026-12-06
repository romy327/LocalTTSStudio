# Local TTS Studio

Turn text into speech and save it as a WAV file. Speech is generated in your browser on this computer, without an account or API key.

[Get started](#start-the-studio) · [Choose a voice](#pick-a-model) · [Adjust delivery](#adjust-the-delivery) · [Make a batch](#generate-multiple-clips) · [Troubleshoot](#troubleshooting)

## Start the studio

1. Install Node.js 20 or newer.
2. On Windows, double-click `Start-LocalTTSStudio.bat`. Keep the launcher window open while using the studio.
3. If the browser does not open automatically, open the **Local** address printed in the launcher window. The studio starts at port 5173 when available and tries the next port if it is busy.

You’ll need internet access for the initial setup and the first use of each model or voice. The first download may take a few minutes.

To start from a terminal, open the project folder and run `npm install` followed by `npm run dev`. Open the local address printed in the terminal.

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
| **Malayalam**, **Tamil**, or **Hindi** | Each offers **Ninada Female**, **Ninada Male**, and **Original MMS voice**. | 24 kHz for Ninada, 16 kHz for MMS |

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
| **Extra sentence pause** | All voices | Adds up to 1 second of silence between sentences within a recording. |
| **Voice presence** | All voices | Boosts upper midrange frequencies to help speech stand out. Start at 0 dB. |
| **Normalize peak level** | All voices | Adjusts the loudest point of each recording to −1 dBFS. |

### Place a timed pause

Insert `[pause=500]` where you want half a second of silence. Use 0 to 5000 milliseconds. Timed pauses work in single takes and batch lines.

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

## Troubleshooting

- **The studio won’t open.** Check that the launcher window is still open and use the address it shows.
- **A model or voice won’t load.** Check the status message under the Generate button. If this is the first use of the voice, check your internet connection and try again.
- **The language sounds wrong.** Check the selected model and use the sample text above to test it. For Supertonic 2, check the language under **Advanced voice controls**.
- **Speed is disabled.** The **Original MMS voice** has a fixed pace. Choose a Ninada voice for speed and variation controls.
- **Choose output folder is unavailable.** Use the regular download in your browser.

## Model licenses

Kokoro weights use Apache 2.0, Supertonic 2 uses OpenRAIL, and Meta’s MMS weights use CC BY-NC 4.0. Piper provides license and dataset details in each voice’s model card. [Kokoro](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) · [Supertonic 2](https://huggingface.co/onnx-community/Supertonic-TTS-2-ONNX) · [Piper British English](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_GB) · [MMS Malayalam](https://huggingface.co/facebook/mms-tts-mal) · [MMS Tamil](https://huggingface.co/facebook/mms-tts-tam) · [MMS Hindi](https://huggingface.co/facebook/mms-tts-hin)

Ninada weights use CC BY 4.0. [Ninada model card and attribution](https://huggingface.co/gnumanth/ninada)
