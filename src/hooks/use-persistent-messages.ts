import { useCallback, useEffect, useState } from 'react'
import { mergeByKey, readBucket, writeBucket } from '../lib/device-sync-storage'

export interface PersistableMessage {
  id: string | number
  timestamp?: number | string
  server_id?: number
}

export function usePersistentMessages<T extends PersistableMessage>(
  deviceId: string,
  threadKey: string,
  remoteMessages: T[] | undefined,
) {
  const [messages, setMessages] = useState<T[]>([])
  const [isHydrated, setIsHydrated] = useState(false)

  useEffect(() => {
    let mounted = true
    setIsHydrated(false)

    void readBucket<T[]>('messages', deviceId, threadKey, []).then((cached) => {
      if (!mounted) return
      setMessages(cached)
      setIsHydrated(true)
    })

    return () => {
      mounted = false
    }
  }, [deviceId, threadKey])

  useEffect(() => {
    if (!isHydrated || !remoteMessages) return

    setMessages((prev) => {
      const merged = mergeByKey(
        prev as unknown as Record<string, unknown>[],
        remoteMessages as unknown as Record<string, unknown>[],
        (m) => (m.server_id !== undefined ? `srv:${String(m.server_id)}` : `id:${String(m.id)}`),
        (a, b) => Number(a.timestamp ?? a.server_id ?? 0) - Number(b.timestamp ?? b.server_id ?? 0),
      ) as unknown as T[]

      void writeBucket('messages', deviceId, threadKey, merged)
      return merged
    })
  }, [deviceId, threadKey, remoteMessages, isHydrated])

  const appendMessage = useCallback(
    (msg: T) => {
      setMessages((prev) => {
        const merged = mergeByKey(
          prev as unknown as Record<string, unknown>[],
          [msg] as unknown as Record<string, unknown>[],
          (m) => (m.server_id !== undefined ? `srv:${String(m.server_id)}` : `id:${String(m.id)}`),
          (a, b) => Number(a.timestamp ?? a.server_id ?? 0) - Number(b.timestamp ?? b.server_id ?? 0),
        ) as unknown as T[]

        void writeBucket('messages', deviceId, threadKey, merged)
        return merged
      })
    },
    [deviceId, threadKey],
  )

  return { messages, isHydrated, appendMessage }
}
