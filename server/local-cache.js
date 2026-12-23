import { existsSync } from 'node:fs';
import { readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const cacheParent = fileURLToPath(new URL('../node_modules/.cache', import.meta.url));
const cacheDir = path.join(cacheParent, 'localtts');
const displayPath = 'node_modules/.cache/localtts';

function isAllowedTarget(target) {
  const resolvedParent = path.resolve(cacheParent);
  const resolvedTarget = path.resolve(target);
  return resolvedTarget.startsWith(resolvedParent + path.sep) && path.basename(resolvedTarget) === 'localtts';
}

async function measureDirectory(dir, rootDir = dir, filesList = null) {
  if (!existsSync(dir)) return { exists: false, files: 0, bytes: 0, ...(filesList ? { entries: filesList } : {}) };
  let files = 0;
  let bytes = 0;
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = await measureDirectory(fullPath, rootDir, filesList);
      files += sub.files;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      const info = await stat(fullPath);
      files += 1;
      bytes += info.size;
      if (filesList) {
        filesList.push({
          path: path.relative(rootDir, fullPath).split(path.sep).join('/'),
          bytes: info.size,
          modified: info.mtime.toISOString(),
        });
      }
    }
  }
  return { exists: true, files, bytes, ...(filesList ? { entries: filesList } : {}) };
}

export function localCache() {
  function install(server) {
    server.middlewares.use('/api/local-cache', async (req, res) => {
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
      const route = req.url.split('?')[0];
      try {
        if (route === '/status' && req.method === 'GET') {
          const stats = await measureDirectory(cacheDir, cacheDir, []);
          stats.entries.sort((a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path));
          return send(200, { available: true, path: displayPath, ...stats });
        }
        if (route === '/clear' && req.method === 'POST') {
          if (req.headers['content-type'] !== 'application/json') {
            return send(405, { error: 'Expected a JSON POST request.' });
          }
          if (!isAllowedTarget(cacheDir)) {
            return send(400, { error: 'Refusing to remove an unexpected cache path.' });
          }
          const before = await measureDirectory(cacheDir);
          if (before.exists) {
            await rm(cacheDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 });
          }
          const after = await measureDirectory(cacheDir);
          if (after.exists) {
            return send(500, {
              error: `Some files in ${displayPath} could not be deleted. Close anything using them and try again.`,
              path: displayPath,
              removedFiles: Math.max(0, before.files - after.files),
              removedBytes: Math.max(0, before.bytes - after.bytes),
              remainingFiles: after.files,
              remainingBytes: after.bytes,
            });
          }
          return send(200, {
            cleared: true,
            path: displayPath,
            removedFiles: before.files,
            removedBytes: before.bytes,
            remainingFiles: 0,
            remainingBytes: 0,
          });
        }
        return send(404, { error: 'Unknown local cache request.' });
      } catch (error) {
        return send(500, { error: error.message || 'Could not access the local cache folder.' });
      }
    });
  }
  return { name: 'local-cache-manager', configureServer: install, configurePreviewServer: install };
}
