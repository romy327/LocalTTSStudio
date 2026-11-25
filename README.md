# Local TTS Studio

Turn text into speech and save it as a WAV file. Speech is generated in your browser on this computer, without an account or API key.

## Start the studio

1. Install Node.js 20 or newer.
2. On Windows, double-click `Start-LocalTTSStudio.bat`. Keep the launcher window open while using the studio.
3. If the browser does not open automatically, visit [Local TTS Studio](http://localhost:5173).

You’ll need internet access for the initial setup and the first use of each model or voice. The first download may take a few minutes.

## Generate and save a recording

1. Select **Single take** and type or paste your script.
2. Choose a **Model** and **Voice**. For Supertonic 2, open **Advanced voice controls** and select the language.
3. Set the **Speed** if the model supports it, then click **Generate speech**.
4. Listen in the audio player and click **Download WAV**. In Chrome or Edge, you can use **Choose output folder** to save directly to a folder you select.

## Pick a model

| Model | Voices and languages |
| --- | --- |
| **Kokoro 82M** | 28 British and American English voices, including Emma, the default. |
| **Piper British English** | Alan, Alba, Aru, Jenny Dioco, Northern English, and Southern English. |
| **Supertonic 2** | 10 voices with support for English, Korean, Spanish, Portuguese, and French. |
| **Malayalam, Tamil, or Hindi · MMS** | One voice per language at a fixed speaking pace. Enter text in the selected language’s script. |

## Adjust the delivery

Open **Advanced voice controls** to fine-tune a take.

- **Extra sentence pause** adds silence between sentences.
- **Voice presence** boosts frequencies that help speech stand out.
- **Normalize peak level** sets the loudest point of each recording to −1 dBFS.
- **Voice variation** and **Rhythm variation** are available in Piper. Lower them for more consistent takes and steadier syllable timing.
- **Synthesis steps** are available in Supertonic 2. More steps can improve quality and take longer to generate.

## Generate multiple clips

Select **Batch lines** and enter one recording per line. Add a filename before a vertical bar if you want to name the clip.

```text
DH001 | Guardian, the Archive is under attack.
DH002 | Prepare your Hoverboard.
```

Click **Generate batch**. Two or more clips are saved as a ZIP of WAV files. A batch with one clip opens in the audio player, where you can click **Download WAV**.

## If you get stuck

- **The studio won’t open.** Check that the launcher window is still open and use the address it shows.
- **A model or voice won’t load.** Check your internet connection and try generating again.
- **Choose output folder is unavailable.** Use the regular download in your browser.

## Model licenses

Kokoro weights use Apache 2.0, Supertonic 2 uses OpenRAIL, and Meta’s MMS weights use CC BY-NC 4.0. Piper provides license and dataset details in each voice’s model card. [Kokoro](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) · [Supertonic 2](https://huggingface.co/onnx-community/Supertonic-TTS-2-ONNX) · [Piper British English](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_GB) · [MMS Malayalam](https://huggingface.co/facebook/mms-tts-mal) · [MMS Tamil](https://huggingface.co/facebook/mms-tts-tam) · [MMS Hindi](https://huggingface.co/facebook/mms-tts-hin)
