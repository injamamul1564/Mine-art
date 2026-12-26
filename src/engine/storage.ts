import { CanvasConfig, GalleryArtwork, LayerMeta } from '../types/paint';

const DB_NAME = 'mine_art_memory_v1';
const DB_VERSION = 1;
const STORE_ARTWORKS = 'artworks';
const STORE_META = 'meta';

export interface SavedLayerRecord {
  meta: LayerMeta;
  blob: Blob;
}

export interface SavedArtworkRecord {
  id: string;
  config: CanvasConfig;
  activeLayerId: string;
  layers: SavedLayerRecord[];
  updatedAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ARTWORKS)) {
        db.createObjectStore(STORE_ARTWORKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Failed to open IndexedDB'));
    };
  });
  return dbPromise;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

function blobToCanvas(blob: Blob, width: number, height: number): Promise<HTMLCanvasElement> {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
      }
      URL.revokeObjectURL(url);
      resolve(canvas);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(canvas);
    };
    img.src = url;
  });
}

/** Save a complete artwork (all layers + metadata + canvas config) to IndexedDB */
export async function saveArtworkToMemory(
  artworkId: string,
  config: CanvasConfig,
  layers: LayerMeta[],
  activeLayerId: string,
  layerCanvases: Map<string, HTMLCanvasElement>
): Promise<boolean> {
  try {
    const db = await openDb();
    const savedLayers: SavedLayerRecord[] = [];
    for (const meta of layers) {
      const c = layerCanvases.get(meta.id);
      if (!c) continue;
      const blob = await canvasToPngBlob(c);
      if (blob) {
        savedLayers.push({ meta, blob });
      }
    }
    const record: SavedArtworkRecord = {
      id: artworkId,
      config,
      activeLayerId,
      layers: savedLayers,
      updatedAt: Date.now(),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_ARTWORKS, 'readwrite');
      tx.objectStore(STORE_ARTWORKS).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}

/** Load a saved artwork's layers & canvas config from IndexedDB */
export async function loadArtworkFromMemory(artworkId: string): Promise<{
  config: CanvasConfig;
  activeLayerId: string;
  layers: LayerMeta[];
  canvases: Map<string, HTMLCanvasElement>;
} | null> {
  try {
    const db = await openDb();
    const record = await new Promise<SavedArtworkRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_ARTWORKS, 'readonly');
      const req = tx.objectStore(STORE_ARTWORKS).get(artworkId);
      req.onsuccess = () => resolve(req.result as SavedArtworkRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!record || !record.layers || record.layers.length === 0) return null;

    const canvases = new Map<string, HTMLCanvasElement>();
    const layers: LayerMeta[] = [];
    for (const item of record.layers) {
      const canvas = await blobToCanvas(item.blob, record.config.width, record.config.height);
      canvases.set(item.meta.id, canvas);
      layers.push(item.meta);
    }
    return {
      config: record.config,
      activeLayerId: layers.some((l) => l.id === record.activeLayerId)
        ? record.activeLayerId
        : layers[0].id,
      layers,
      canvases,
    };
  } catch {
    return null;
  }
}

/** Delete an artwork's full layer data from IndexedDB */
export async function deleteArtworkFromMemory(artworkId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_ARTWORKS, 'readwrite');
      tx.objectStore(STORE_ARTWORKS).delete(artworkId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

/** Persist the gallery list in IndexedDB as a high-capacity backup to localStorage */
export async function saveGalleryIndex(gallery: GalleryArtwork[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put(gallery, 'gallery_index');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function loadGalleryIndex(): Promise<GalleryArtwork[] | null> {
  try {
    const db = await openDb();
    return await new Promise<GalleryArtwork[] | null>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get('gallery_index');
      req.onsuccess = () => resolve((req.result as GalleryArtwork[]) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

/** Save/load reference image blob so reference pictures stay after refresh */
export async function saveReferenceBlob(blob: Blob | null): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      const store = tx.objectStore(STORE_META);
      if (blob) store.put(blob, 'reference_image');
      else store.delete('reference_image');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function loadReferenceBlob(): Promise<Blob | null> {
  try {
    const db = await openDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get('reference_image');
      req.onsuccess = () => resolve((req.result as Blob) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}
