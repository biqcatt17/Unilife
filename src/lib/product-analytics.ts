export type ProductEvent = {
  event: string;
  timestamp: string;
  payload: Record<string, unknown>;
};

const STORAGE_KEY = "unilife_beta_events";
const memoryStore = new Map<string, string>();

function getStorage(): Storage | undefined {
  if (typeof window !== "undefined" && window.localStorage) return window.localStorage;

  if (typeof globalThis !== "undefined") {
    const storage = (globalThis as typeof globalThis & { localStorage?: Storage }).localStorage;
    if (storage) return storage;
  }

  const memoryStorage: Storage = {
    length: 0,
    clear: () => { memoryStore.clear(); },
    getItem: (key: string) => memoryStore.get(key) ?? null,
    key: (index: number) => Array.from(memoryStore.keys())[index] ?? null,
    removeItem: (key: string) => { memoryStore.delete(key); },
    setItem: (key: string, value: string) => { memoryStore.set(key, value); },
  } as Storage;

  Object.defineProperty(globalThis, "localStorage", {
    value: memoryStorage,
    configurable: true,
    writable: true,
  });

  return memoryStorage;
}

export function getProductEvents(): ProductEvent[] {
  try {
    const storage = getStorage();
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as ProductEvent[] : [];
  } catch {
    return [];
  }
}

export function trackProductEvent(event: string, payload: Record<string, unknown> = {}) {
  try {
    const storage = getStorage();
    const events = getProductEvents();
    const snapshot = [...events, {
      event,
      timestamp: new Date().toISOString(),
      payload,
    }].slice(-200);

    storage?.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Beta instrumentation should never block the product flow.
  }
}

export function clearProductEvents() {
  try {
    getStorage()?.removeItem(STORAGE_KEY);
  } catch {
    // No-op if storage is unavailable.
  }
}
