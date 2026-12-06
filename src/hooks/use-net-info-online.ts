import { useEffect, useState } from 'react'
import NetInfo from '@react-native-community/netinfo'
import { useConnection } from '../stores/connection'

export function useNetInfoOnline(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(true)
  const setNetworkOnline = useConnection(
    (s) => (s as { setNetworkOnline?: (online: boolean) => void }).setNetworkOnline,
  )

  useEffect(() => {
    let mounted = true
    const applyState = (next: boolean) => {
      if (!mounted) return
      setIsOnline(next)
      setNetworkOnline?.(next)
    }

    void NetInfo.fetch()
      .then((state) => {
        applyState(Boolean(state.isConnected && (state.isInternetReachable ?? true)))
      })
      .catch(() => undefined)

    const unsubscribe = NetInfo.addEventListener((state) => {
      applyState(Boolean(state.isConnected && (state.isInternetReachable ?? true)))
    })

    return () => {
      mounted = false
      unsubscribe()
    }
  }, [setNetworkOnline])

  return isOnline
}
