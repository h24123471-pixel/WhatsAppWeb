import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

interface DeviceStoreState {
  selectedDeviceId: string | null
  selectDevice: (id: string | null) => void
}

const memoryStore = new Map<string, string>()

function deviceStorage() {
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

export const useDeviceStore = create<DeviceStoreState>()(
  persist(
    (set) => ({
      selectedDeviceId: null,
      selectDevice: (id) => set({ selectedDeviceId: id }),
    }),
    {
      name: 'WhatsAppweb.device.v1',
      storage: createJSONStorage(() => deviceStorage()),
    },
  ),
)
