import type { PdfDocumentMeta, PdfDocumentRecord, ReadMode } from '../types';
import { createSamplePdfSeeds } from './samplePdfs';

const DB_NAME = 'folio-pdf-library';
const DB_VERSION = 1;
const STORE_NAME = 'documents';
const SEED_FLAG_KEY = 'folio-seeded-v1';

let cachedDbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (cachedDbPromise) return cachedDbPromise;
  cachedDbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onclose = () => {
        cachedDbPromise = null;
      };
      db.onversionchange = () => {
        db.close();
        cachedDbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      cachedDbPromise = null;
      reject(request.error);
    };
  });
  return cachedDbPromise;
}

function toMeta(record: PdfDocumentRecord): PdfDocumentMeta {
  const { data: _data, ...meta } = record;
  return meta;
}

export async function initializeLibrary(): Promise<PdfDocumentMeta[]> {
  const db = await openDatabase();
  const existing = await getAllRecords(db);

  if (existing.length === 0 && !localStorage.getItem(SEED_FLAG_KEY)) {
    const seeds = createSamplePdfSeeds();
    const now = Date.now();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    for (const seed of seeds) {
      const ts = now - seed.minutesAgo * 60_000;
      const record: PdfDocumentRecord = {
        id: seed.id,
        name: seed.name,
        size: seed.data.byteLength,
        pageCount: seed.pageCount,
        downloadedAt: ts,
        lastOpenedAt: ts,
        pinned: seed.pinned,
        lastPage: 1,
        lastMode: 'liquid',
        isSample: true,
        data: seed.data,
      };
      store.put(record);
    }

    await transactionDone(tx);
    localStorage.setItem(SEED_FLAG_KEY, '1');
    const seeded = await getAllRecords(db);
    return sortDocuments(seeded.map(toMeta));
  }

  return sortDocuments(existing.map(toMeta));
}

function getAllRecords(db: IDBDatabase): Promise<PdfDocumentRecord[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result as PdfDocumentRecord[]);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export function sortDocuments(docs: PdfDocumentMeta[]): PdfDocumentMeta[] {
  return [...docs].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.downloadedAt - a.downloadedAt;
  });
}

export async function getDocumentById(id: string): Promise<PdfDocumentRecord | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).get(id);
    request.onsuccess = () => resolve((request.result as PdfDocumentRecord) ?? null);
    request.onerror = () => reject(request.error);
  });
}

export async function saveDocument(record: PdfDocumentRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).put(record);
  await transactionDone(tx);
}

export async function updateDocumentMeta(
  id: string,
  patch: Partial<Pick<PdfDocumentMeta, 'pinned' | 'lastPage' | 'lastOpenedAt' | 'lastMode' | 'pageCount'>>
): Promise<PdfDocumentMeta | null> {
  const db = await openDatabase();
  const current = await new Promise<PdfDocumentRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve((req.result as PdfDocumentRecord) ?? null);
    req.onerror = () => reject(req.error);
  });

  if (!current) return null;
  const updated: PdfDocumentRecord = { ...current, ...patch };
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).put(updated);
  await transactionDone(tx);
  return toMeta(updated);
}

export async function deleteDocument(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).delete(id);
  await transactionDone(tx);
}

export async function restoreSampleLibrary(): Promise<PdfDocumentMeta[]> {
  const db = await openDatabase();
  const seeds = createSamplePdfSeeds();
  const now = Date.now();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  for (const seed of seeds) {
    const ts = now - seed.minutesAgo * 60_000;
    store.put({
      id: seed.id,
      name: seed.name,
      size: seed.data.byteLength,
      pageCount: seed.pageCount,
      downloadedAt: ts,
      lastOpenedAt: ts,
      pinned: seed.pinned,
      lastPage: 1,
      lastMode: 'liquid' as ReadMode,
      isSample: true,
      data: seed.data,
    });
  }
  await transactionDone(tx);
  const all = await getAllRecords(db);
  return sortDocuments(all.map(toMeta));
}
