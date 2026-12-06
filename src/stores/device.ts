import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'

export interface PairedDeviceMeta {
  id: string
  jid?: string
  displayName?: string
  phone?: string
  isPaired: boolean
  lastKnownLoggedIn: boolean
  lastSeenAt: number
}

export interface DeviceUpsertInput {
  id: string
  jid?: string
  displayName?: string
  phone?: string
  isPaired?: boolean
  lastKnownLoggedIn?: boolean
}

interface DeviceStoreState {
  selectedDeviceId: string | null
  pairedDevices: Record<string, PairedDeviceMeta>
  hasHydrated: boolean
  selectDevice: (id: string | null) => void
  upsertDeviceMeta: (meta: DeviceUpsertInput) => void
  markDevicePaired: (id: string, extra?: Omit<DeviceUpsertInput, 'id' | 'isPaired' | 'lastKnownLoggedIn'>) => void
  markDeviceUnpaired: (id: string) => void
  removeDeviceMeta: (id: string) => void
  setHasHydrated: (hydrated: boolean) => void
}

const fallbackMemory = new Map<string, string>()

const persistentDeviceStorage: StateStorage = {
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
      // Keep in-memory fallback if storage write fails temporarily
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

export const useDeviceStore = create<DeviceStoreState>()(
  persist(
    (set) => ({
      selectedDeviceId: null,
      pairedDevices: {},
      hasHydrated: false,

      selectDevice: (id) =>
        set((state) => {
          const cleanId = id?.trim() || null
          if (!cleanId) {
            return { selectedDeviceId: null }
          }
          const existing = state.pairedDevices[cleanId]
          return {
            selectedDeviceId: cleanId,
            pairedDevices: {
              ...state.pairedDevices,
              [cleanId]: {
                id: cleanId,
                jid: existing?.jid,
                displayName: existing?.displayName ?? cleanId,
                phone: existing?.phone,
                isPaired: existing?.isPaired ?? false,
                lastKnownLoggedIn: existing?.lastKnownLoggedIn ?? false,
                lastSeenAt: Date.now(),
              },
            },
          }
        }),

      upsertDeviceMeta: (meta) =>
        set((state) => {
          const cleanId = meta.id.trim()
          if (!cleanId) return state
          const prev = state.pairedDevices[cleanId]
          const nextPaired =
            typeof meta.isPaired === 'boolean'
              ? meta.isPaired
              : prev?.isPaired ?? false
          const nextLoggedIn =
            typeof meta.lastKnownLoggedIn === 'boolean'
              ? meta.lastKnownLoggedIn
              : nextPaired || (prev?.lastKnownLoggedIn ?? false)

          return {
            pairedDevices: {
              ...state.pairedDevices,
              [cleanId]: {
                id: cleanId,
                jid: meta.jid ?? prev?.jid,
                displayName: meta.displayName ?? prev?.displayName ?? cleanId,
                phone: meta.phone ?? prev?.phone,
                isPaired: nextPaired,
                lastKnownLoggedIn: nextLoggedIn,
                lastSeenAt: Date.now(),
              },
            },
          }
        }),

      markDevicePaired: (id, extra) =>
        set((state) => {
          const cleanId = id.trim()
          if (!cleanId) return state
          const prev = state.pairedDevices[cleanId]
          return {
            selectedDeviceId: cleanId,
            pairedDevices: {
              ...state.pairedDevices,
              [cleanId]: {
                id: cleanId,
                jid: extra?.jid ?? prev?.jid,
                displayName: extra?.displayName ?? prev?.displayName ?? cleanId,
                phone: extra?.phone ?? prev?.phone,
                isPaired: true,
                lastKnownLoggedIn: true,
                lastSeenAt: Date.now(),
              },
            },
          }
        }),

      markDeviceUnpaired: (id) =>
        set((state) => {
          const cleanId = id.trim()
          if (!cleanId || !state.pairedDevices[cleanId]) return state
          const prev = state.pairedDevices[cleanId]
          return {
            pairedDevices: {
              ...state.pairedDevices,
              [cleanId]: {
                ...prev,
                isPaired: false,
                lastKnownLoggedIn: false,
                lastSeenAt: Date.now(),
              },
            },
          }
        }),

      removeDeviceMeta: (id) =>
        set((state) => {
          const cleanId = id.trim()
          if (!cleanId) return state
          const nextMap = { ...state.pairedDevices }
          delete nextMap[cleanId]
          return {
            selectedDeviceId:
              state.selectedDeviceId === cleanId ? null : state.selectedDeviceId,
            pairedDevices: nextMap,
          }
        }),

      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),
    }),
    {
      name: 'WhatsAppweb.device.v1',
      storage: createJSONStorage(() => persistentDeviceStorage),
      partialize: ({ selectedDeviceId, pairedDevices }) => ({
        selectedDeviceId,
        pairedDevices,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true)
      },
    },
  ),
)

export function hasStoredPairedSession(
  pairedDevices: Record<string, PairedDeviceMeta>,
  preferredDeviceId?: string | null,
): PairedDeviceMeta | null {
  if (preferredDeviceId && pairedDevices[preferredDeviceId]) {
    const preferred = pairedDevices[preferredDeviceId]
    if (preferred.isPaired || preferred.lastKnownLoggedIn) {
      return preferred
    }
  }
  const list = Object.values(pairedDevices)
  const matched = list.find((item) => item.isPaired || item.lastKnownLoggedIn)
  return matched ?? null
}
