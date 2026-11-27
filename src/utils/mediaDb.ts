const DB_NAME = 'the_magical_gift_media_v1';
const DB_VERSION = 3;
const VIDEO_STORE = 'videos';
const AUDIO_STORE = 'audio';
const ASSET_STORE = 'assets';

export const LOCAL_BACKGROUND_IDB_KEY = 'bg_custom_media';
export const LOCAL_BACKGROUND_MARKER = 'idb://bg_custom_media';
export const LOCAL_INTRO_VIDEO_IDB_KEY = 'intro_video';
export const LOCAL_INTRO_VIDEO_MARKER = 'idb://intro_video';

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(VIDEO_STORE)) {
          db.createObjectStore(VIDEO_STORE);
        }
        if (!db.objectStoreNames.contains(AUDIO_STORE)) {
          db.createObjectStore(AUDIO_STORE);
        }
        if (!db.objectStoreNames.contains(ASSET_STORE)) {
          db.createObjectStore(ASSET_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
        };
        resolve(db);
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function toStorableBlob(blob: Blob): Promise<Blob> {
  // Materialize File/Blob bytes before opening the IndexedDB transaction so mobile/WebKit
  // browsers do not lose file-handle permissions across page reloads.
  try {
    if (typeof blob.arrayBuffer === 'function') {
      const buffer = await blob.arrayBuffer();
      return new Blob([buffer], { type: blob.type || 'application/octet-stream' });
    }
  } catch {
    // Fall back to original blob reference if arrayBuffer() is unavailable
  }
  return blob;
}

async function saveBlob(storeName: string, id: string, blob: Blob): Promise<boolean> {
  const storableBlob = await toStorableBlob(blob);
  const db = await openMediaDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(storableBlob, id);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function getBlob(storeName: string, id: string): Promise<Blob | null> {
  const db = await openMediaDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(id);
      let result: Blob | null = null;
      req.onsuccess = () => {
        result = req.result instanceof Blob ? req.result : null;
      };
      tx.oncomplete = () => {
        db.close();
        resolve(result);
      };
      tx.onerror = () => {
        db.close();
        resolve(null);
      };
      tx.onabort = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function deleteBlob(storeName: string, id: string): Promise<void> {
  const db = await openMediaDb();
  if (!db) return;
  try {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
    tx.onabort = () => db.close();
  } catch {
    db.close();
  }
}

async function clearStore(storeName: string): Promise<void> {
  const db = await openMediaDb();
  if (!db) return;
  try {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
    tx.onabort = () => db.close();
  } catch {
    db.close();
  }
}

export function saveLocalVideoBlob(id: string, blob: Blob): Promise<boolean> {
  return saveBlob(VIDEO_STORE, id, blob);
}

export function getLocalVideoBlob(id: string): Promise<Blob | null> {
  return getBlob(VIDEO_STORE, id);
}

export function deleteLocalVideoBlob(id: string): Promise<void> {
  return deleteBlob(VIDEO_STORE, id);
}

export function clearAllLocalVideos(): Promise<void> {
  return clearStore(VIDEO_STORE);
}

export function saveLocalAudioBlob(id: string, blob: Blob): Promise<boolean> {
  return saveBlob(AUDIO_STORE, id, blob);
}

export function getLocalAudioBlob(id: string): Promise<Blob | null> {
  return getBlob(AUDIO_STORE, id);
}

export function deleteLocalAudioBlob(id: string): Promise<void> {
  return deleteBlob(AUDIO_STORE, id);
}

export function clearAllLocalAudio(): Promise<void> {
  return clearStore(AUDIO_STORE);
}

export function saveLocalAssetBlob(id: string, blob: Blob): Promise<boolean> {
  return saveBlob(ASSET_STORE, id, blob);
}

export function getLocalAssetBlob(id: string): Promise<Blob | null> {
  return getBlob(ASSET_STORE, id);
}

export function deleteLocalAssetBlob(id: string): Promise<void> {
  return deleteBlob(ASSET_STORE, id);
}

export function clearAllLocalAssets(): Promise<void> {
  return clearStore(ASSET_STORE);
}

export interface StoredMediaInventoryItem {
  store: 'videos' | 'audio' | 'assets';
  key: string;
  bytes: number;
  mimeType: string;
}

export async function listAllStoredMediaKeys(): Promise<StoredMediaInventoryItem[]> {
  const db = await openMediaDb();
  if (!db) return [];

  const readStore = (storeName: 'videos' | 'audio' | 'assets'): Promise<StoredMediaInventoryItem[]> =>
    new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const keysReq = store.getAllKeys();
        const valsReq = store.getAll();
        tx.oncomplete = () => {
          const keys = Array.isArray(keysReq.result) ? keysReq.result : [];
          const vals = Array.isArray(valsReq.result) ? valsReq.result : [];
          const items: StoredMediaInventoryItem[] = keys.map((k, idx) => {
            const v = vals[idx];
            return {
              store: storeName,
              key: String(k),
              bytes: v instanceof Blob ? v.size : 0,
              mimeType: v instanceof Blob ? v.type || 'application/octet-stream' : 'unknown',
            };
          });
          resolve(items);
        };
        tx.onerror = () => resolve([]);
        tx.onabort = () => resolve([]);
      } catch {
        resolve([]);
      }
    });

  try {
    const [vids, auds, assets] = await Promise.all([
      readStore('videos'),
      readStore('audio'),
      readStore('assets'),
    ]);
    db.close();
    return [...vids, ...auds, ...assets];
  } catch {
    db.close();
    return [];
  }
}

export interface DeviceStorageEstimate {
  usageBytes: number;
  quotaBytes: number;
  percentUsed: number;
  lowStorage: boolean;
  supported: boolean;
}

export async function estimateDeviceStorage(): Promise<DeviceStorageEstimate> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return {
      usageBytes: 0,
      quotaBytes: 0,
      percentUsed: 0,
      lowStorage: false,
      supported: false,
    };
  }
  try {
    const est = await navigator.storage.estimate();
    const usage = typeof est.usage === 'number' ? est.usage : 0;
    const quota = typeof est.quota === 'number' ? est.quota : 0;
    const pct = quota > 0 ? Math.min(100, Math.round((usage / quota) * 1000) / 10) : 0;
    return {
      usageBytes: usage,
      quotaBytes: quota,
      percentUsed: pct,
      lowStorage: pct >= 85 || (quota > 0 && quota - usage < 45 * 1024 * 1024),
      supported: true,
    };
  } catch {
    return {
      usageBytes: 0,
      quotaBytes: 0,
      percentUsed: 0,
      lowStorage: false,
      supported: false,
    };
  }
}
