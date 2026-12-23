import { defineConfig } from 'vite';
import { googleTts } from './server/google-tts.js';
import { localCache } from './server/local-cache.js';

export default defineConfig({ plugins: [googleTts(), localCache()] });
