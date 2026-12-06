import { useEffect, useState } from 'react'
import { onlineManager } from '@tanstack/react-query'
import { useConnection } from '../stores/connection'

export function useNetInfoOnline(): boolean {
  const storeOnline = useConnection((state) => state.isOnline)
  const setNetworkOnline = useConnection((state) => state.setNetworkOnline)
  const [online, setOnline] = useState<boolean>(() => {
    const managerOnline = onlineManager.isOnline()
    return typeof managerOnline === 'boolean' ? managerOnline : storeOnline
  })

  useEffect(() => {
    let active = true

    const syncState = (nextOnline: boolean) => {
      if (!active) return
      setOnline(nextOnline)
      setNetworkOnline(nextOnline)
    }

    const current = onlineManager.isOnline()
    if (typeof current === 'boolean') {
      syncState(current)
    }

    const unsubscribe = onlineManager.subscribe((isOnline) => {
      syncState(Boolean(isOnline))
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [setNetworkOnline])

  return online
}
