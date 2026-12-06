import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  QueryClient,
  dehydrate,
  hydrate,
  type DehydratedState,
  type Query,
} from '@tanstack/react-query'
import { TransportGuardError } from './api-error'

const OFFLINE_STALE_TIME_MS = 1000 * 60 * 5 // 5 minutes
const OFFLINE_GC_TIME_MS = 1000 * 60 * 60 * 24 * 7 // 7 days
const CACHE_STORAGE_KEY = 'WhatsAppweb.queryCache.v1'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      networkMode: 'offlineFirst',
      staleTime: OFFLINE_STALE_TIME_MS,
      gcTime: OFFLINE_GC_TIME_MS,
      retry: (failureCount, error) => {
        if (error instanceof TransportGuardError) return false
        return failureCount < 3
      },
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
    mutations: {
      networkMode: 'offlineFirst',
      retry: (failureCount, error) => {
        if (error instanceof TransportGuardError) return false
        return failureCount < 2
      },
    },
  },
})

const PERSISTED_ROOT_KEYS = new Set([
  'chats',
  'chat-list',
  'chat-messages',
  'chat-last-sender-preview',
  'chat-avatar',
  'media',
  'contacts',
  'updates',
  'devices',
])

export function shouldPersistQuery(query: Query): boolean {
  const rootKey = String(query.queryKey[0] ?? '')
  return PERSISTED_ROOT_KEYS.has(rootKey) && query.state.status === 'success'
}

let persistenceInitialized = false
let saveTimer: ReturnType<typeof setTimeout> | null = null

async function writeCacheSnapshot(): Promise<void> {
  try {
    const state: DehydratedState = dehydrate(queryClient, {
      shouldDehydrateQuery: shouldPersistQuery,
    })
    const payload = JSON.stringify({
      version: 1,
      savedAt: Date.now(),
      state,
    })
    await AsyncStorage.setItem(CACHE_STORAGE_KEY, payload)
  } catch {
    // Ignore storage write errors so UI never breaks offline
  }
}

function scheduleCacheSave(): void {
  if (saveTimer !== null) {
    clearTimeout(saveTimer)
  }
  saveTimer = setTimeout(() => {
    saveTimer = null
    void writeCacheSnapshot()
  }, 800)
}

export async function restoreOfflineCache(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as {
      version?: number
      savedAt?: number
      state?: DehydratedState
    }
    if (!parsed?.state || typeof parsed.savedAt !== 'number') return
    if (Date.now() - parsed.savedAt > OFFLINE_GC_TIME_MS) {
      await AsyncStorage.removeItem(CACHE_STORAGE_KEY)
      return
    }
    hydrate(queryClient, parsed.state)
  } catch {
    // Ignore corrupt or unreadable cache snapshot
  }
}

/** Restore persisted offline cache and keep saving successful query updates. */
export function initOfflineCachePersistence(): void {
  if (persistenceInitialized) return
  persistenceInitialized = true

  void restoreOfflineCache()

  queryClient.getQueryCache().subscribe((event) => {
    if (event.type === 'updated' || event.type === 'added') {
      scheduleCacheSave()
    }
  })
}

/** Cancel in-flight reads and remove cached data scoped to a single deviceId. */
export function discardDeviceCache(deviceId: string): void {
  const cleanDeviceId = deviceId.trim()
  if (!cleanDeviceId) return

  void queryClient.cancelQueries({
    predicate: (query) => query.queryKey.includes(cleanDeviceId),
  })
  queryClient.removeQueries({
    predicate: (query) => query.queryKey.includes(cleanDeviceId),
  })
  scheduleCacheSave()
}

/** Cancel in-flight server reads and drop all cached responses and mutation state. */
export function discardPrivateCache(): void {
  void queryClient.cancelQueries()
  queryClient.clear()
  if (saveTimer !== null) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
  void AsyncStorage.removeItem(CACHE_STORAGE_KEY).catch(() => {})
}
