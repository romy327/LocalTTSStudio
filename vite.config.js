import { defineConfig } from 'vite';
import { googleTts } from './server/google-tts.js';

export default defineConfig({ plugins: [googleTts()] });
