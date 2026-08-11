import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = '@shezhire/cache/';

export async function cacheSet(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify({ ts: Date.now(), data: value }));
  } catch {}
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (!raw) return null;
    return (JSON.parse(raw) as { ts: number; data: T }).data;
  } catch {
    return null;
  }
}

export async function cacheDelete(key: string): Promise<void> {
  try { await AsyncStorage.removeItem(PREFIX + key); } catch {}
}

// Update a specific item inside a cached array by id
export async function cachePatch<T extends { id: string }>(
  key: string,
  id: string,
  patch: Partial<T>,
): Promise<void> {
  const arr = await cacheGet<T[]>(key);
  if (!arr) return;
  await cacheSet(key, arr.map(item => item.id === id ? { ...item, ...patch } : item));
}

export async function cacheRemoveItem<T extends { id: string }>(
  key: string,
  id: string,
): Promise<void> {
  const arr = await cacheGet<T[]>(key);
  if (!arr) return;
  await cacheSet(key, arr.filter(item => item.id !== id));
}
