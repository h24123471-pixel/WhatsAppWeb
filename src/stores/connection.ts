import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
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
  /** Immutable id for this session with a server. Not a secret. */
  connectionId: string | null
  status: ConnectionStatus
  connect: (
    baseUrl: string,
    username?: string,
    password?: string,
    allowInsecureHttp?: boolean,
  ) => Promise<TestResult>
  boot: () => Promise<void>
  disconnect: () => void
  markUnauthorized: () => void
}

export function hasBasicCredentials(username?: string | null, password?: string | null): boolean {
  return Boolean(username && password)
}

const memoryStore = new Map<string, string>()

function connectionStorage() {
  return {
    getItem: (key: string) => memoryStore.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memoryStore.set(key, value)
    },
    removeItem: (key: string) => {
      memoryStore.delete(key)
    },
  }
}

function createSessionId(): string {
  const runtimeCrypto = (globalThis as unknown as {
    crypto?: { getRandomValues: (arr: Uint32Array) => Uint32Array }
  }).crypto
  if (runtimeCrypto) {
    return runtimeCrypto
      .getRandomValues(new Uint32Array(4))
      .join('-')
  }
  return `conn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function resolveDefaultBaseUrl(): string {
  const apiUrl = getApiBaseUrl()
  return apiUrl ? normalizeBaseUrl(apiUrl) : ''
}

export const useConnection = create<ConnectionState>()(
  persist(
    (set, get) => {
      const adopt = (next: {
        baseUrl: string
        username: string | null
        password: string | null
        allowInsecureHttp: boolean
      }) => {
        // Cancel and drop the previous session before the new id is visible,
        // so a late response cannot be stored for the new connection.
        discardPrivateCache()
        set({
          ...next,
          connectionId: createSessionId(),
          status: 'connected',
        })
      }

      const initialUrl = resolveDefaultBaseUrl()

      return {
        baseUrl: initialUrl || null,
        username: null,
        password: null,
        allowInsecureHttp: false,
        connectionId: initialUrl ? createSessionId() : null,
        status: initialUrl ? 'connected' : 'unconfigured',

        connect: async (rawUrl, username, password, allowInsecureHttp = false) => {
          const baseUrl = normalizeBaseUrl(rawUrl) || resolveDefaultBaseUrl()
          const hasCredentials = hasBasicCredentials(username, password)
          if (refusesInsecureCredentials(baseUrl, hasCredentials, allowInsecureHttp)) {
            return 'insecure'
          }
          adopt({
            baseUrl,
            username: username || null,
            password: password || null,
            allowInsecureHttp,
          })
          return 'ok'
        },

        boot: async () => {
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
          adopt({
            baseUrl: targetUrl,
            username: state.username,
            password: state.password,
            allowInsecureHttp: state.allowInsecureHttp,
          })
        },

        disconnect: () => {
          discardPrivateCache()
          const fallbackUrl = resolveDefaultBaseUrl()
          set({
            baseUrl: fallbackUrl || null,
            username: null,
            password: null,
            allowInsecureHttp: false,
            connectionId: fallbackUrl ? createSessionId() : null,
            status: fallbackUrl ? 'connected' : 'unconfigured',
          })
        },

        markUnauthorized: () => {
          // Avoid locking out direct pairing flow on 401 responses
        },
      }
    },
    {
      name: 'WhatsAppweb.connection.v1',
      storage: createJSONStorage(() => connectionStorage()),
      partialize: ({ baseUrl, username, password, allowInsecureHttp }) => ({
        baseUrl,
        username,
        password,
        allowInsecureHttp,
      }),
    },
  ),
)
