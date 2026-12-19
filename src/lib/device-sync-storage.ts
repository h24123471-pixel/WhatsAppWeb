import AsyncStorage from '@react-native-async-storage/async-storage'

export type SyncBucket = 'chats' | 'profiles' | 'messages' | 'channels'

const PREFIX = 'ww_sync_v1'

function safePart(value: string | undefined, fallback = 'default'): string {
  const trimmed = (value ?? '').trim()
  return encodeURIComponent(trimmed.length > 0 ? trimmed : fallback)
}

function bucketKey(bucket: SyncBucket, deviceId: string, scope = 'default'): string {
  return `${PREFIX}:${bucket}:${safePart(deviceId)}:${safePart(scope)}`
}

export async function readBucket<T>(
  bucket: SyncBucket,
  deviceId: string,
  scope = 'default',
  fallback: T,
): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(bucketKey(bucket, deviceId, scope))
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export async function writeBucket<T>(
  bucket: SyncBucket,
  deviceId: string,
  scope = 'default',
  data: T,
): Promise<void> {
  try {
    await AsyncStorage.setItem(bucketKey(bucket, deviceId, scope), JSON.stringify(data))
  } catch {
    // Epuka crash endapo disk/storage imejaa au JSON ni kubwa kupita kiasi
  }
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v
  }
  return out as Partial<T>
}

export function mergeByKey<T extends Record<string, unknown>>(
  existing: T[],
  incoming: T[],
  getKey: (item: T) => string,
  sortBy?: (a: T, b: T) => number,
): T[] {
  const map = new Map<string, T>()

  for (const item of existing) {
    const key = getKey(item)
    if (!key) continue
    map.set(key, item)
  }

  for (const item of incoming) {
    const key = getKey(item)
    if (!key) continue
    const prev = map.get(key)
    map.set(key, prev ? { ...prev, ...stripUndefined(item) } : item)
  }

  const list = Array.from(map.values())
  return sortBy ? list.sort(sortBy) : list
}
