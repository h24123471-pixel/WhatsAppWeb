import { useEffect, useMemo } from 'react'
import { Alert, StyleSheet, View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import type { RegistryDevice } from './api/types'
import { isMessageOrChatEvent, onWsEvent } from './lib/events'
import { wsClient } from './lib/ws'
import { useConnection } from './stores/connection'
import { useDeviceStore } from './stores/device'
import LodPage from './pages/loda'

function useBootstrap() {
  const queryClient = useQueryClient()

  useEffect(() => {
    void useConnection.getState().boot()
  }, [])

  useEffect(() => {
    wsClient.sync()
    const unsubscribeConnection = useConnection.subscribe(() => wsClient.sync())
    const unsubscribeDevice = useDeviceStore.subscribe(() => wsClient.sync())
    return () => {
      unsubscribeConnection()
      unsubscribeDevice()
      wsClient.stop()
    }
  }, [])

  useEffect(
    () =>
      onWsEvent((event) => {
        switch (event.code) {
          case 'LOGIN_SUCCESS':
          case 'LIST_DEVICES':
          case 'DEVICE_LOGGED_OUT':
            void queryClient.invalidateQueries({ queryKey: ['devices'] })
            break
          case 'DEVICE_STREAM_REPLACED':
          case 'DEVICE_TEMPORARY_BAN':
          case 'DEVICE_REACHOUT_TIMELOCK': {
            void queryClient.invalidateQueries({ queryKey: ['devices'] })
            const deviceId = (event.result as { device_id?: string } | null)?.device_id
            const message = deviceId ? `${deviceId}: ${event.message}` : event.message
            Alert.alert('Device Notice', message)
            break
          }
          case 'DEVICE_REMOVED': {
            void queryClient.invalidateQueries({ queryKey: ['devices'] })
            const removed = (event.result as { device_id?: string } | null)?.device_id
            const { selectedDeviceId, selectDevice } = useDeviceStore.getState()
            if (removed && removed === selectedDeviceId) selectDevice(null)
            break
          }
          default:
            if (isMessageOrChatEvent(String(event.code || ''))) {
              void queryClient.invalidateQueries({ queryKey: ['chat-list'] })
              void queryClient.invalidateQueries({ queryKey: ['chat-messages'] })
              void queryClient.invalidateQueries({ queryKey: ['chat-last-sender-preview'] })
            }
            break
        }
      }),
    [queryClient],
  )
}

export function useActiveRouteDevice(): RegistryDevice | null {
  const selectedDeviceId = useDeviceStore(
    (state: { selectedDeviceId: string | null }) => state.selectedDeviceId,
  )

  return useMemo(() => {
    if (!selectedDeviceId) return null
    return {
      id: selectedDeviceId,
      display_name: selectedDeviceId,
      jid: '',
      connected: false,
      logged_in: false,
      state: 'disconnected',
      created_at: '',
    } as unknown as RegistryDevice
  }, [selectedDeviceId])
}

export function AppView() {
  useBootstrap()

  return (
    <View style={styles.container}>
      <LodPage />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
})

export default AppView
