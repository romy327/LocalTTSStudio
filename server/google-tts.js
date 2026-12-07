import { randomUUID } from 'node:crypto';

const api = 'https://generativelanguage.googleapis.com/v1beta';

async function requestGoogle(path, key, body) {
  const response = await fetch(api + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(180_000),
  });
  if (!response.ok) {
    if ([400, 401, 403].includes(response.status)) {
      throw new Error(`Google rejected the request (HTTP ${response.status}). Check the API key, project access, and selected voice.`);
    }
    if (response.status === 429) throw new Error('Google AI Studio quota exceeded. Check usage and billing in AI Studio.');
    throw new Error(`Google AI Studio request failed (HTTP ${response.status}).`);
  }
  return response.json();
}

async function listVoices(key) {
  const voices = [];
  let token;
  do {
    const query = new URLSearchParams({ page_size: '1000' });
    if (token) query.set('page_token', token);
    const page = await requestGoogle(`/voices?${query}`, key);
    voices.push(...(page.voices ?? []).filter((voice) => voice.id).map((voice) => ({
      id: voice.id, name: voice.displayName ?? voice.display_name ?? voice.id,
      locale: voice.languageCode ?? voice.language_code ?? '',
      accent: voice.accent ?? '', kind: voice.gender ?? '',
    })));
    token = page.nextPageToken ?? page.next_page_token;
  } while (token);
  return voices;
}

function dialogueContent(text, style) {
  const content = text.split(/\r?\n/).filter((line) => line.trim()).map((line) => {
    const turn = /^\s*([AB])(?:\s*\[([^\]\r\n]{1,600})\])?\s*:\s*(\S.*?)\s*$/.exec(line);
    if (!turn) throw new Error('Google dialogue needs one turn per line, such as A [warm]: Hello!');
    const [, speaker, turnStyle, transcript] = turn;
    return {
      type: 'text',
      text: transcript,
      annotations: [{ type: 'speech_metadata', speaker, ...((turnStyle || style) ? { style: turnStyle || style } : {}) }],
    };
  });
  if (new Set(content.map((part) => part.annotations[0].speaker)).size !== 2) {
    throw new Error('Google dialogue needs at least one turn for both A and B.');
  }
  return content;
}

export function googleTts() {
  function install(server) {
    // Credentials last only for this local server session.
    const sessions = new Map();
    server.middlewares.use('/api/google-tts', async (req, res) => {
      const send = (status, value) => {
        res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(value));
      };
      if (!/^(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/.test(req.headers.host ?? '')
        || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
        || (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`)
        || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) {
        return send(403, { error: 'Open Local TTS Studio from its local address.' });
      }
      const path = req.url.split('?')[0];
      const session = /(?:^|;\s*)local_tts_google=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
      const key = sessions.get(session);
      try {
        if (path === '/voices' && req.method === 'GET') {
          return send(200, { connected: Boolean(key), voices: key ? await listVoices(key) : [] });
        }
        if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') {
          return send(405, { error: 'Expected a JSON POST request.' });
        }
        req.setEncoding('utf8');
        let json = '';
        for await (const chunk of req) {
          json += chunk;
          if (json.length > 40_000) return send(413, { error: 'Google AI Studio request is too large.' });
        }
        const body = JSON.parse(json);
        if (path === '/connect') {
          const newKey = typeof body.key === 'string' && body.key.trim();
          if (!newKey || !/^[\w.-]{10,256}$/.test(newKey)) return send(400, { error: 'Enter your Gemini API key.' });
          const voices = await listVoices(newKey);
          sessions.delete(session);
          const id = randomUUID();
          sessions.set(id, newKey);
          res.setHeader('Set-Cookie', `local_tts_google=${id}; HttpOnly; SameSite=Strict; Path=/api/google-tts`);
          return send(200, { connected: true, voices });
        }
        if (path === '/disconnect') {
          sessions.delete(session);
          res.setHeader('Set-Cookie', 'local_tts_google=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/api/google-tts');
          return send(200, { connected: false, voices: [] });
        }
        if (path !== '/synthesize') return send(404, { error: 'Unknown Google AI Studio request.' });
        if (!key) return send(401, { error: 'Connect your Google AI Studio API key first.' });
        const { text, voice, style, secondVoice } = body;
        if (typeof text !== 'string' || !text.trim() || text.length > 5000
          || typeof voice !== 'string' || !voice || voice.length > 256
          || typeof style !== 'string' || style.length > 600
          || (secondVoice !== undefined && (typeof secondVoice !== 'string' || secondVoice.length > 256))) {
          return send(400, { error: 'Enter text and select a Google AI Studio voice.' });
        }
        let content;
        try {
          content = secondVoice ? dialogueContent(text, style) : [{
            type: 'text', text,
            ...(style ? { annotations: [{ type: 'speech_metadata', style }] } : {}),
          }];
        } catch (error) {
          return send(400, { error: error.message });
        }
        const result = await requestGoogle('/interactions', key, {
          model: 'gemini-3.8-flash-tts',
          store: false,
          input: [{ type: 'user_input', content }],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: secondVoice ? { speakers: [{ speaker: 'A', voice }, { speaker: 'B', voice: secondVoice }] } : [{ voice }],
          },
        });
        const audio = result.steps?.filter((step) => step.type === 'model_output')
          .flatMap((step) => step.content ?? []).findLast((part) => part.type === 'audio' && part.data);
        if (!audio) throw new Error('Google AI Studio returned no audio.');
        res.writeHead(200, { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' });
        res.end(Buffer.from(audio.data, 'base64'));
      } catch (error) {
        const message = error.message.startsWith('Google') ? error.message : 'Could not complete the Google AI Studio request.';
        send(502, { error: message });
      }
    });
  }
  return { name: 'local-google-tts', configureServer: install, configurePreviewServer: install };
}
