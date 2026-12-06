import { useEffect, useState } from 'react'
import { onlineManager } from '@tanstack/react-query'
import { useConnection } from '../stores/connection'

export function useNetInfoOnline(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() => onlineManager.isOnline())
  const setNetworkOnline = useConnection(
    (s) => (s as { setNetworkOnline?: (online: boolean) => void }).setNetworkOnline,
  )

  useEffect(() => {
    const apply = (next: boolean) => {
      setIsOnline(next)
      setNetworkOnline?.(next)
    }

    apply(onlineManager.isOnline())
    const unsubscribe = onlineManager.subscribe((next) => {
      apply(Boolean(next))
    })

    return () => {
      unsubscribe()
    }
  }, [setNetworkOnline])

  return isOnline
}
