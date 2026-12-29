"use client";

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();

const DEFAULT_STALE_MS = 30_000; // 30s fresh window before background refresh

/**
 * Lightweight Stale-While-Revalidate JSON fetch helper.
 * - Immediately returns cached data if available (0 ms tab switch)
 * - Deduplicates concurrent identical GET requests
 * - Revalidates stale entries silently in the background via onRevalidate
 */
export function getCachedJson<T>(url: string): T | null {
  const entry = memoryCache.get(url);
  return entry ? (entry.data as T) : null;
}

export async function fetchCachedJson<T>(
  url: string,
  options?: {
    staleTimeMs?: number;
    force?: boolean;
    onRevalidate?: (fresh: T) => void;
  }
): Promise<T> {
  const staleTimeMs = options?.staleTimeMs ?? DEFAULT_STALE_MS;
  const force = options?.force ?? false;
  const existing = memoryCache.get(url);

  const doNetworkFetch = (): Promise<T> => {
    const inflight = inflightRequests.get(url);
    if (inflight) return inflight as Promise<T>;

    const req = fetch(url)
      .then((r) => r.json() as Promise<T>)
      .then((json) => {
        memoryCache.set(url, { data: json, timestamp: Date.now() });
        return json;
      })
      .finally(() => {
        inflightRequests.delete(url);
      });

    inflightRequests.set(url, req);
    return req;
  };

  if (existing && !force) {
    const age = Date.now() - existing.timestamp;
    if (age > staleTimeMs) {
      // Stale-While-Revalidate: return cached immediately, refresh silently
      void doNetworkFetch()
        .then((fresh) => {
          options?.onRevalidate?.(fresh);
        })
        .catch(() => {
          // ignore background refresh error
        });
    }
    return existing.data as T;
  }

  return doNetworkFetch();
}

/** Prefetch a JSON endpoint into memory cache (e.g. on sidebar hover) */
export function prefetchJson(url: string, staleTimeMs = DEFAULT_STALE_MS): void {
  const existing = memoryCache.get(url);
  if (existing && Date.now() - existing.timestamp < staleTimeMs) return;
  if (inflightRequests.has(url)) return;
  void fetchCachedJson(url, { staleTimeMs }).catch(() => {});
}

/** Invalidate cached entries matching a URL prefix (call after POST/PUT/DELETE) */
export function invalidateCache(urlPrefix: string): void {
  for (const key of memoryCache.keys()) {
    if (key.startsWith(urlPrefix)) {
      memoryCache.delete(key);
    }
  }
}
