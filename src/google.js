export const studioVoices = [
  'Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir', 'Leda', 'Orus', 'Aoede',
  'Callirrhoe', 'Autonoe', 'Enceladus', 'Iapetus', 'Umbriel', 'Algieba',
  'Despina', 'Erinome', 'Algenib', 'Rasalgethi', 'Laomedeia', 'Achernar',
  'Alnilam', 'Schedar', 'Gacrux', 'Pulcherrima', 'Achird', 'Zubenelgenubi',
  'Vindemiatrix', 'Sadachbia', 'Sadaltager', 'Sulafat',
].map((name) => ({ id: name, name, accent: 'Multilingual' }));

export async function googleRequest(path, body) {
  const response = await fetch(`/api/google-tts/${path}`, body === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error ?? 'Google AI Studio is unavailable. Start the app with the local launcher.');
  }
  return response;
}

export const googleSamples = {
  style: {
    label: 'Delivery style',
    hint: 'The delivery prompt applies to the whole take. Try changing the mood, pitch, or pace.',
    voice: 'Sulafat',
    style: 'Warm storyteller, gently upbeat, with a measured pace and a soft finish.',
    script: 'The rain had just stopped. Outside, the entire city smelled like a garden.',
  },
  dialogue: {
    label: 'Two voices',
    hint: 'A uses the main Voice menu. B uses Speaker B. A style in square brackets applies to that turn.',
    voice: 'Puck',
    secondVoice: 'Kore',
    style: '',
    script: 'A [bright and curious]: Did you hear that? <short pause> It came from the hallway.\nB [quiet, low pitch]: I did. Let’s take a look.\nA [relieved]: <chuckle> It’s just the cat!',
  },
  modulation: {
    label: 'Voice modulation',
    hint: 'Angle brackets cue pauses or human sounds. Capitals, commas, and ellipses can shape emphasis and rhythm.',
    voice: 'Orus',
    style: 'Start softly. Build suspense with a low pitch and careful emphasis.',
    script: 'Wait... <short pause> did you see THAT? <gasp> The lights blinked twice. <long pause> Okay, take a breath. <breath> One step at a time.',
  },
};

export async function generateGoogleSpeech(text, { voice, googleStyle, secondVoice }) {
  const response = await googleRequest('synthesize', { text, voice, style: googleStyle, secondVoice });
  const decoder = new OfflineAudioContext(1, 1, 24000);
  const audio = await decoder.decodeAudioData(await response.arrayBuffer());
  return { audio: audio.getChannelData(0) };
}
