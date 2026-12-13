import { INITIAL_SEED } from '../data/seedData';
import type { CampusDatabase } from '../types/campus';

const STORAGE_KEY = 'campus_crew_db_v2';

function readLocalStore(): CampusDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_SEED));
      return structuredClone(INITIAL_SEED);
    }
    const parsed = JSON.parse(raw);
    return { ...structuredClone(INITIAL_SEED), ...parsed };
  } catch {
    return structuredClone(INITIAL_SEED);
  }
}

function writeLocalStore(data: CampusDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors if very large PDFs are stored on server
  }
}

export async function loadAllCollections(): Promise<CampusDatabase> {
  try {
    const res = await fetch('/api/state');
    if (res.ok) {
      const data = (await res.json()) as CampusDatabase;
      writeLocalStore(data);
      return data;
    }
  } catch {
    // Fallback to localStorage
  }
  return readLocalStore();
}

export async function saveRecord<T extends Record<string, any> & { id?: string }>(
  collectionName: keyof CampusDatabase,
  record: T
): Promise<T & { id: string }> {
  let saved: (T & { id: string }) | null = null;
  try {
    const res = await fetch(`/api/collection/${String(collectionName)}/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
    if (res.ok) {
      saved = (await res.json()) as T & { id: string };
    }
  } catch {
    // Fallback below
  }

  const item: T & { id: string } =
    saved || {
      ...record,
      id:
        record.id ||
        `${String(collectionName).slice(0, 3)}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    };

  const store = readLocalStore();
  const list = (store[collectionName] as unknown as Array<{ id: string }>) || [];
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx >= 0) {
    list[idx] = item;
  } else {
    list.unshift(item);
  }
  (store as unknown as Record<string, unknown>)[collectionName] = list;
  writeLocalStore(store);
  return item;
}

export async function deleteRecord(
  collectionName: keyof CampusDatabase,
  id: string
): Promise<void> {
  try {
    await fetch(`/api/collection/${String(collectionName)}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  } catch {
    // Continue to update local cache
  }
  const store = readLocalStore();
  const list = (store[collectionName] as unknown as Array<{ id: string }>) || [];
  (store as unknown as Record<string, unknown>)[collectionName] = list.filter((x) => x.id !== id);
  writeLocalStore(store);
}

export async function replaceCollection<T>(
  collectionName: keyof CampusDatabase,
  items: T[]
): Promise<void> {
  try {
    await fetch(`/api/collection/${String(collectionName)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(items),
    });
  } catch {
    // Continue to update local cache
  }
  const store = readLocalStore();
  (store as unknown as Record<string, unknown>)[collectionName] = items;
  writeLocalStore(store);
}

export async function resetDemoDatabase(): Promise<CampusDatabase> {
  try {
    const res = await fetch('/api/reset', { method: 'POST' });
    if (res.ok) {
      const fresh = (await res.json()) as CampusDatabase;
      writeLocalStore(fresh);
      return fresh;
    }
  } catch {
    // Fallback
  }
  const fresh = structuredClone(INITIAL_SEED);
  writeLocalStore(fresh);
  return fresh;
}
