import AsyncStorage from '@react-native-async-storage/async-storage'
import { QueryClient } from '@tanstack/react-query'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { persistQueryClient } from '@tanstack/query-persist-client'
import { TransportGuardError } from './api-error'

const OFFLINE_STALE_TIME_MS = 1000 * 60 * 5 // 5 minutes
const OFFLINE_GC_TIME_MS = 1000 * 60 * 60 * 24 * 7 // 7 days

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

const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'WhatsAppweb.queryCache.v1',
  throttleTime: 1000,
})

let persistenceInitialized = false

/** Attach durable offline cache persistence to the QueryClient once. */
export function initOfflineCachePersistence(): void {
  if (persistenceInitialized) return
  persistenceInitialized = true

  persistQueryClient({
    queryClient,
    persister: asyncStoragePersister,
    maxAge: OFFLINE_GC_TIME_MS,
    buster: 'v1',
    dehydrateOptions: {
      shouldDehydrateQuery: (query) => {
        const rootKey = String(query.queryKey[0] ?? '')
        return [
          'chats',
          'chat-list',
          'chat-messages',
          'chat-last-sender-preview',
          'chat-avatar',
          'media',
          'contacts',
          'updates',
          'devices',
        ].includes(rootKey)
      },
    },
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
}

/** Cancel in-flight server reads and drop all cached responses and mutation state. */
export function discardPrivateCache(): void {
  void queryClient.cancelQueries()
  queryClient.clear()
}
