/**
 * Mirror calculator progress to sessionStorage and localStorage.
 * sessionStorage is preferred (it matches a single tab). localStorage is
 * the fallback when a Clerk redirect drops the session copy, so answers
 * survive the round trip to sign-in / sign-up.
 */

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface StorePair {
  session: KeyValueStore | null;
  local: KeyValueStore | null;
}

export function browserStores(): StorePair {
  if (typeof window === "undefined") return { session: null, local: null };
  try {
    return { session: window.sessionStorage, local: window.localStorage };
  } catch {
    return { session: null, local: null };
  }
}

export function memoryStore(initial: Record<string, string> = {}): KeyValueStore {
  const data = { ...initial };
  return {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
}

export function writeBoth(key: string, value: string, stores: StorePair = browserStores()): void {
  for (const store of [stores.session, stores.local]) {
    if (!store) continue;
    try {
      store.setItem(key, value);
    } catch {
      // quota, private mode, or a thrown mock — try the other store
    }
  }
}

/** sessionStorage first, then localStorage. */
export function readEither(key: string, stores: StorePair = browserStores()): string | null {
  for (const store of [stores.session, stores.local]) {
    if (!store) continue;
    try {
      const value = store.getItem(key);
      if (value != null) return value;
    } catch {
      // unreadable store — try the next one
    }
  }
  return null;
}

export function removeBoth(key: string, stores: StorePair = browserStores()): void {
  for (const store of [stores.session, stores.local]) {
    if (!store) continue;
    try {
      store.removeItem(key);
    } catch {
      // ignore
    }
  }
}
