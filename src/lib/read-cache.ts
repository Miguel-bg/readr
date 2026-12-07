// Browser-only, bounded, short-lived cache. Never share private data between requests on the server.
const entries = new Map<string, { expires: number; value: Promise<unknown> }>()

export function clearReadCache() {
  entries.clear()
}

if (typeof window !== 'undefined') {
  window.addEventListener('readr:auth-change', clearReadCache)
  window.addEventListener('focus', clearReadCache)
}

export function cachedRead<T>(key: string, load: () => Promise<T>, ttl = 15_000): Promise<T> {
  if (typeof window === 'undefined') return load()
  const hit = entries.get(key)
  if (hit && hit.expires > Date.now()) return hit.value as Promise<T>
  if (entries.size >= 100) entries.delete(entries.keys().next().value!)
  const value = load().catch((error) => {
    if (entries.get(key)?.value === value) entries.delete(key)
    throw error
  })
  entries.set(key, { value, expires: Date.now() + ttl })
  return value
}
