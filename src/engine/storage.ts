import type {
  CustomFontRecord,
  MediaItem,
  SavedProjectMeta,
  SerializedProjectPayload,
} from "../types/editor";

const DB_NAME = "FreeCutFastDB";
const DB_VER = 1;
const STORE_PROJECTS = "projects";
const STORE_MEDIA = "mediaBlobs";
const STORE_FONTS = "customFonts";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        db.createObjectStore(STORE_MEDIA, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(STORE_FONTS)) {
        db.createObjectStore(STORE_FONTS, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export interface StoredProjectRecord {
  id: string;
  name: string;
  updatedAt: number;
  duration: number;
  aspect: SerializedProjectPayload["aspect"];
  mediaCount: number;
  clipCount: number;
  captionCount: number;
  payload: SerializedProjectPayload;
}

export async function saveProjectToDB(
  payload: SerializedProjectPayload,
  media: MediaItem[],
  duration: number
): Promise<SavedProjectMeta> {
  const db = await openDB();
  const tx = db.transaction([STORE_PROJECTS, STORE_MEDIA], "readwrite");
  const pStore = tx.objectStore(STORE_PROJECTS);
  const mStore = tx.objectStore(STORE_MEDIA);

  const rec: StoredProjectRecord = {
    id: payload.id,
    name: payload.name,
    updatedAt: payload.updatedAt,
    duration,
    aspect: payload.aspect,
    mediaCount: media.length,
    clipCount: payload.clips.length,
    captionCount: payload.texts.length,
    payload,
  };
  pStore.put(rec);

  for (const m of media) {
    if (m.file && m.file.size > 0) {
      mStore.put({
        key: `${payload.id}::${m.id}`,
        projectId: payload.id,
        mediaId: m.id,
        blob: m.file,
        name: m.name,
      });
    }
  }

  await txDone(tx);
  db.close();
  return {
    id: rec.id,
    name: rec.name,
    updatedAt: rec.updatedAt,
    duration: rec.duration,
    aspect: rec.aspect,
    mediaCount: rec.mediaCount,
    clipCount: rec.clipCount,
    captionCount: rec.captionCount,
  };
}

export async function listSavedProjects(): Promise<SavedProjectMeta[]> {
  const db = await openDB();
  const tx = db.transaction(STORE_PROJECTS, "readonly");
  const store = tx.objectStore(STORE_PROJECTS);
  const all = await new Promise<StoredProjectRecord[]>((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return all
    .map((r) => ({
      id: r.id,
      name: r.name,
      updatedAt: r.updatedAt,
      duration: r.duration,
      aspect: r.aspect,
      mediaCount: r.mediaCount,
      clipCount: r.clipCount,
      captionCount: r.captionCount,
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function loadProjectFromDB(projectId: string): Promise<{
  payload: SerializedProjectPayload;
  blobs: Map<string, Blob>;
} | null> {
  const db = await openDB();
  const tx = db.transaction([STORE_PROJECTS, STORE_MEDIA], "readonly");
  const pStore = tx.objectStore(STORE_PROJECTS);
  const mStore = tx.objectStore(STORE_MEDIA);

  const rec = await new Promise<StoredProjectRecord | undefined>((resolve, reject) => {
    const req = pStore.get(projectId);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  if (!rec) {
    db.close();
    return null;
  }

  const blobs = new Map<string, Blob>();
  for (const meta of rec.payload.mediaMeta) {
    const item = await new Promise<{ blob?: Blob } | undefined>((resolve, reject) => {
      const req = mStore.get(`${projectId}::${meta.id}`);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (item?.blob) {
      blobs.set(meta.id, item.blob);
    }
  }
  db.close();
  return { payload: rec.payload, blobs };
}

export async function deleteProjectFromDB(projectId: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORE_PROJECTS, STORE_MEDIA], "readwrite");
  tx.objectStore(STORE_PROJECTS).delete(projectId);
  const mStore = tx.objectStore(STORE_MEDIA);
  const keys = await new Promise<IDBValidKey[]>((resolve, reject) => {
    const req = mStore.getAllKeys();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  for (const k of keys) {
    if (String(k).startsWith(`${projectId}::`)) {
      mStore.delete(k);
    }
  }
  await txDone(tx);
  db.close();
}

export async function saveCustomFontToDB(rec: CustomFontRecord): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_FONTS, "readwrite");
  tx.objectStore(STORE_FONTS).put(rec);
  await txDone(tx);
  db.close();
}

export async function listCustomFontsFromDB(): Promise<CustomFontRecord[]> {
  const db = await openDB();
  const tx = db.transaction(STORE_FONTS, "readonly");
  const res = await new Promise<CustomFontRecord[]>((resolve, reject) => {
    const req = tx.objectStore(STORE_FONTS).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return res.sort((a, b) => a.createdAt - b.createdAt);
}

export async function deleteCustomFontFromDB(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_FONTS, "readwrite");
  tx.objectStore(STORE_FONTS).delete(id);
  await txDone(tx);
  db.close();
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ""));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [head, b64] = dataUrl.split(",");
  const mimeMatch = /data:([^;]+)/.exec(head || "");
  const mime = mimeMatch ? mimeMatch[1] : "application/octet-stream";
  const bin = atob(b64 || "");
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
