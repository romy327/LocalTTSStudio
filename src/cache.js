export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / (1024 ** index);
  return `${value >= 100 || index === 0 ? Math.round(value) : value.toFixed(1)} ${units[index]}`;
}

async function fetchLocalCacheStatus() {
  try {
    const response = await fetch('/api/local-cache/status', { cache: 'no-store' });
    if (!response.ok) return { available: false, exists: false, files: 0, bytes: 0, entries: [] };
    return await response.json();
  } catch {
    return { available: false, exists: false, files: 0, bytes: 0, entries: [] };
  }
}

function readableCacheUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const cleanPath = decodeURIComponent(parsed.pathname).replace(/^\/+/, '');
    return cleanPath || parsed.href;
  } catch {
    return rawUrl;
  }
}

function listStorageEntries(storage) {
  const items = [];
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key === null) continue;
      const value = storage.getItem(key) ?? '';
      items.push({ key, bytes: (key.length + value.length) * 2 });
    }
  } catch {
    // Ignore storage access restrictions.
  }
  return items;
}

export async function getCacheDetails() {
  const buckets = [];
  let browserUsageBytes = 0;
  let browserQuotaBytes = 0;

  if (typeof caches !== 'undefined') {
    try {
      const names = await caches.keys();
      for (const name of names) {
        const entries = [];
        let bucketBytes = 0;
        let hasUnknownSizes = false;
        try {
          const cache = await caches.open(name);
          const requests = await cache.keys();
          for (const request of requests) {
            let bytes = null;
            let contentType = '';
            try {
              const response = await cache.match(request);
              if (response) {
                const header = response.headers.get('content-length');
                if (header && /^\d+$/.test(header)) {
                  bytes = Number(header);
                  bucketBytes += bytes;
                } else {
                  hasUnknownSizes = true;
                }
                contentType = response.headers.get('content-type')?.split(';')[0] ?? '';
              }
            } catch {
              hasUnknownSizes = true;
            }
            entries.push({
              url: request.url,
              label: readableCacheUrl(request.url),
              bytes,
              contentType,
            });
          }
          entries.sort((a, b) => (b.bytes ?? -1) - (a.bytes ?? -1) || a.label.localeCompare(b.label));
        } catch {
          // Ignore unreadable cache bucket.
        }
        buckets.push({ name, count: entries.length, bytes: bucketBytes, hasUnknownSizes, entries });
      }
    } catch {
      // Cache Storage may be unavailable in restricted contexts.
    }
  }

  if (navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      browserUsageBytes = estimate.usage ?? 0;
      browserQuotaBytes = estimate.quota ?? 0;
    } catch {
      // Storage estimate is optional.
    }
  }

  const indexedDatabases = [];
  if (typeof indexedDB !== 'undefined' && typeof indexedDB.databases === 'function') {
    try {
      for (const db of await indexedDB.databases()) {
        if (db.name) indexedDatabases.push(db.name);
      }
    } catch {
      // Ignore if browser blocks listing IndexedDB databases.
    }
  }

  const localDisk = await fetchLocalCacheStatus();
  const localStorageItems = listStorageEntries(localStorage);
  const sessionStorageItems = listStorageEntries(sessionStorage);

  return {
    buckets,
    browserUsageBytes,
    browserQuotaBytes,
    indexedDatabases,
    localStorageItems,
    sessionStorageItems,
    localDisk,
  };
}

export async function inspectCaches() {
  const cacheNames = [];
  let cacheEntries = 0;
  let browserUsageBytes = 0;

  if (typeof caches !== 'undefined') {
    try {
      const names = await caches.keys();
      cacheNames.push(...names);
      for (const name of names) {
        try {
          const cache = await caches.open(name);
          const keys = await cache.keys();
          cacheEntries += keys.length;
        } catch {
          // Ignore individual unreadable cache buckets.
        }
      }
    } catch {
      // Cache Storage may be unavailable in restricted contexts.
    }
  }

  if (navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      browserUsageBytes = estimate.usage ?? 0;
    } catch {
      // Storage estimate is optional.
    }
  }

  let indexedDbCount = 0;
  if (typeof indexedDB !== 'undefined' && typeof indexedDB.databases === 'function') {
    try {
      indexedDbCount = (await indexedDB.databases()).filter((db) => db.name).length;
    } catch {
      // Ignore if browser blocks listing IndexedDB databases.
    }
  }

  const localDisk = await fetchLocalCacheStatus();
  const storageKeys = (safeCount(() => localStorage.length) + safeCount(() => sessionStorage.length));

  return {
    cacheNames,
    cacheEntries,
    browserUsageBytes,
    indexedDbCount,
    storageKeys,
    localDisk,
  };
}

function safeCount(fn) {
  try {
    return fn();
  } catch {
    return 0;
  }
}

function deleteDatabase(name) {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = () => resolve(true);
      request.onerror = () => resolve(false);
      request.onblocked = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function clearAllCaches({ disposeMemory }) {
  const errors = [];
  let deletedCaches = 0;
  let failedCaches = 0;
  let deletedDatabases = 0;
  let clearedStorageKeys = 0;
  let localDiskResult = { available: false, removedFiles: 0, removedBytes: 0, remainingBytes: 0 };

  if (typeof disposeMemory === 'function') {
    try {
      await disposeMemory();
    } catch (error) {
      errors.push(`Memory cleanup: ${error.message}`);
    }
  }

  if (typeof caches !== 'undefined') {
    try {
      const names = await caches.keys();
      for (const name of names) {
        try {
          const deleted = await caches.delete(name);
          if (deleted) deletedCaches += 1;
          else failedCaches += 1;
        } catch (error) {
          failedCaches += 1;
          errors.push(`Browser cache "${name}": ${error.message}`);
        }
      }
    } catch (error) {
      errors.push(`Browser Cache Storage: ${error.message}`);
    }
  }

  try {
    if (localStorage.length > 0) {
      clearedStorageKeys += localStorage.length;
      localStorage.clear();
    }
  } catch {
    // Ignore storage access restrictions.
  }

  try {
    if (sessionStorage.length > 0) {
      clearedStorageKeys += sessionStorage.length;
      sessionStorage.clear();
    }
  } catch {
    // Ignore storage access restrictions.
  }

  if (typeof indexedDB !== 'undefined' && typeof indexedDB.databases === 'function') {
    try {
      const dbs = await indexedDB.databases();
      for (const db of dbs) {
        if (!db.name) continue;
        if (await deleteDatabase(db.name)) deletedDatabases += 1;
        else errors.push(`IndexedDB "${db.name}" is still locked. Close other tabs of this app and try again.`);
      }
    } catch (error) {
      errors.push(`IndexedDB: ${error.message}`);
    }
  }

  try {
    const response = await fetch('/api/local-cache/clear', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (response.status === 404) {
      localDiskResult = { available: false, removedFiles: 0, removedBytes: 0, remainingBytes: 0 };
    } else {
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        errors.push(payload.error || 'Could not clear the local disk cache folder.');
        localDiskResult = {
          available: true,
          removedFiles: payload.removedFiles ?? 0,
          removedBytes: payload.removedBytes ?? 0,
          remainingBytes: payload.remainingBytes ?? 0,
          path: payload.path,
        };
      } else {
        localDiskResult = {
          available: true,
          removedFiles: payload.removedFiles ?? 0,
          removedBytes: payload.removedBytes ?? 0,
          remainingBytes: payload.remainingBytes ?? 0,
          path: payload.path,
        };
      }
    }
  } catch {
    localDiskResult = { available: false, removedFiles: 0, removedBytes: 0, remainingBytes: 0 };
  }

  return {
    deletedCaches,
    failedCaches,
    deletedDatabases,
    clearedStorageKeys,
    localDiskResult,
    errors,
  };
}
