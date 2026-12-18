import AsyncStorage from '@react-native-async-storage/async-storage'

export type SyncBucket = 'chats' | 'profiles' | 'messages' | 'channels'

const PREFIX = 'ww_sync_v1'

function bucketKey(bucket: SyncBucket, deviceId: string, scope = 'default'): string {
  return `${PREFIX}:${bucket}:${encodeURIComponent(deviceId)}:${encodeURIComponent(scope)}`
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
    // Epuka crash endapo disk/storage imejaa
  }
}

export function mergeByKey<T extends Record<string, unknown>>(
  existing: T[],
  incoming: T[],
  getKey: (item: T) => string,
  sortBy?: (a: T, b: T) => number,
): T[] {
  const map = new Map<string, T>()

  for (const item of existing) {
    map.set(getKey(item), item)
  }

  for (const item of incoming) {
    const key = getKey(item)
    const prev = map.get(key)
    map.set(key, prev ? { ...prev, ...item } : item)
  }

  const list = Array.from(map.values())
  return sortBy ? list.sort(sortBy) : list
}
