import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { getApiBaseUrl } from '../api/api'
import { discardPrivateCache } from '../lib/query-client'
import { normalizeBaseUrl, refusesInsecureCredentials } from '../lib/url'

export type ConnectionStatus =
  | 'booting'
  | 'unconfigured'
  | 'connected'
  | 'unauthorized'
  | 'unreachable'
  | 'insecure'

export type TestResult = 'ok' | 'unauthorized' | 'not-gowa' | 'unreachable' | 'insecure'

export interface ConnectionState {
  baseUrl: string | null
  username: string | null
  password: string | null
  /** Set when the operator accepts credential-bearing remote HTTP. */
  allowInsecureHttp: boolean
  /** Stable id for this server/account session. Not a secret. */
  connectionId: string | null
  status: ConnectionStatus
  isOnline: boolean
  hasHydrated: boolean
  connect: (
    baseUrl: string,
    username?: string,
    password?: string,
    allowInsecureHttp?: boolean,
  ) => Promise<TestResult>
  boot: () => Promise<void>
  disconnect: () => void
  markUnauthorized: () => void
  setNetworkOnline: (online: boolean) => void
  setHasHydrated: (hydrated: boolean) => void
}

export function hasBasicCredentials(username?: string | null, password?: string | null): boolean {
  return Boolean(username && password)
}

const fallbackMemory = new Map<string, string>()

const persistentStorage: StateStorage = {
  getItem: async (key: string) => {
    try {
      const value = await AsyncStorage.getItem(key)
      if (value !== null) return value
      return fallbackMemory.get(key) ?? null
    } catch {
      return fallbackMemory.get(key) ?? null
    }
  },
  setItem: async (key: string, value: string) => {
    fallbackMemory.set(key, value)
    try {
      await AsyncStorage.setItem(key, value)
    } catch {
      // Keep in-memory fallback if disk write fails temporarily
    }
  },
  removeItem: async (key: string) => {
    fallbackMemory.delete(key)
    try {
      await AsyncStorage.removeItem(key)
    } catch {
      // Ignore storage removal failure
    }
  },
}

function hashSessionKey(input: string): string {
  let hash = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return `sess-${(hash >>> 0).toString(36)}`
}

function buildSessionId(
  baseUrl: string,
  username: string | null,
  existingId?: string | null,
): string {
  const identityKey = `${normalizeBaseUrl(baseUrl)}::${username ?? ''}`
  if (existingId && existingId.startsWith('sess-')) {
    return existingId
  }
  return hashSessionKey(identityKey)
}

function resolveDefaultBaseUrl(): string {
  const apiUrl = getApiBaseUrl()
  return apiUrl ? normalizeBaseUrl(apiUrl) : ''
}

export const useConnection = create<ConnectionState>()(
  persist(
    (set, get) => {
      const applySession = (
        next: {
          baseUrl: string
          username: string | null
          password: string | null
          allowInsecureHttp: boolean
        },
        options: { resetCache: boolean },
      ) => {
        const prev = get()
        const nextSessionId = buildSessionId(
          next.baseUrl,
          next.username,
          prev.baseUrl === next.baseUrl && prev.username === next.username
            ? prev.connectionId
            : null,
        )

        if (options.resetCache) {
          discardPrivateCache()
        }

        set({
          ...next,
          connectionId: nextSessionId,
          status: 'connected',
        })
      }

      const initialUrl = resolveDefaultBaseUrl()

      return {
        baseUrl: initialUrl || null,
        username: null,
        password: null,
        allowInsecureHttp: false,
        connectionId: initialUrl ? buildSessionId(initialUrl, null) : null,
        status: initialUrl ? 'connected' : 'unconfigured',
        isOnline: true,
        hasHydrated: false,

        connect: async (rawUrl, username, password, allowInsecureHttp = false) => {
          const baseUrl = normalizeBaseUrl(rawUrl) || resolveDefaultBaseUrl()
          const normalizedUser = username || null
          const normalizedPass = password || null
          const hasCredentials = hasBasicCredentials(normalizedUser, normalizedPass)

          if (refusesInsecureCredentials(baseUrl, hasCredentials, allowInsecureHttp)) {
            set({ status: 'insecure' })
            return 'insecure'
          }

          const prev = get()
          const identityChanged =
            (prev.baseUrl && normalizeBaseUrl(prev.baseUrl) !== baseUrl) ||
            (prev.username ?? null) !== normalizedUser

          applySession(
            {
              baseUrl,
              username: normalizedUser,
              password: normalizedPass,
              allowInsecureHttp,
            },
            { resetCache: Boolean(identityChanged) },
          )
          return 'ok'
        },

        boot: async () => {
          set({ status: 'booting' })
          const state = get()
          const targetUrl = normalizeBaseUrl(state.baseUrl || '') || resolveDefaultBaseUrl()

          if (!targetUrl) {
            set({ status: 'unconfigured', connectionId: null })
            return
          }

          const hasCredentials = hasBasicCredentials(state.username, state.password)
          if (refusesInsecureCredentials(targetUrl, hasCredentials, state.allowInsecureHttp)) {
            set({ status: 'insecure', connectionId: null })
            return
          }

          applySession(
            {
              baseUrl: targetUrl,
              username: state.username,
              password: state.password,
              allowInsecureHttp: state.allowInsecureHttp,
            },
            { resetCache: false },
          )
        },

        disconnect: () => {
          discardPrivateCache()
          const fallbackUrl = resolveDefaultBaseUrl()
          set({
            baseUrl: fallbackUrl || null,
            username: null,
            password: null,
            allowInsecureHttp: false,
            connectionId: fallbackUrl ? buildSessionId(fallbackUrl, null) : null,
            status: fallbackUrl ? 'connected' : 'unconfigured',
          })
        },

        markUnauthorized: () => {
          // Keep pairing accessible without locking out offline/session transitions
        },

        setNetworkOnline: (online) => {
          set({ isOnline: online })
        },

        setHasHydrated: (hydrated) => {
          set({ hasHydrated: hydrated })
        },
      }
    },
    {
      name: 'WhatsAppweb.connection.v1',
      storage: createJSONStorage(() => persistentStorage),
      partialize: ({ baseUrl, username, password, allowInsecureHttp, connectionId }) => ({
        baseUrl,
        username,
        password,
        allowInsecureHttp,
        connectionId,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true)
      },
    },
  ),
)
