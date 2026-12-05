import { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, StyleSheet, View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import type { ChatInfo } from './api/chat'
import type { RegistryDevice } from './api/types'
import { LoginCodeDialog } from './features/session/login-code-dialog'
import { LoginQrDialog } from './features/session/login-qr-dialog'
import { isMessageOrChatEvent, onWsEvent } from './lib/events'
import { wsClient } from './lib/ws'
import { useConnection } from './stores/connection'
import { useDeviceStore } from './stores/device'
import AccountPage from './pages/account'
import CallsPage from './pages/calls'
import ChatsPage from './pages/chats'
import CommunitiesPage from './pages/communities'
import ContactPage from './pages/contact'
import LodPage from './pages/loda'
import ScheduledPage from './pages/scheduled'
import SettingsPage from './pages/settings'
import UpdatesPage from './pages/updates'

export type AppRoute =
  | 'loader'
  | 'qr'
  | 'phone'
  | 'chats'
  | 'updates'
  | 'communities'
  | 'calls'
  | 'contact'
  | 'account'
  | 'settings'
  | 'scheduled'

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

  const activeDevice = useActiveRouteDevice()
  const [route, setRoute] = useState<AppRoute>('loader')
  const [selectedChatJid, setSelectedChatJid] = useState<string | undefined>(undefined)

  const handleLoaderNavigate = useCallback((target: '/chats' | '/login/qr') => {
    setRoute(target === '/chats' ? 'chats' : 'qr')
  }, [])

  const handleFeedback = useCallback((message: string, variant: 'success' | 'error') => {
    Alert.alert(variant === 'success' ? 'Success' : 'Notice', message)
  }, [])

  const handleSelectChat = useCallback((chat: ChatInfo) => {
    setSelectedChatJid(chat.jid)
  }, [])

  const handleOpenContact = useCallback(() => {
    setRoute('contact')
  }, [])

  const handleNavigateTab = useCallback((tab: 'chats' | 'updates' | 'communities' | 'calls') => {
    setRoute(tab)
  }, [])

  const handleNavigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute)
  }, [])

  const handleBackToChats = useCallback(() => {
    setRoute('chats')
  }, [])

  const handleSelectContact = useCallback((jid: string) => {
    setSelectedChatJid(jid)
    setRoute('chats')
  }, [])

  return (
    <View style={styles.container}>
      {route === 'loader' ? (
        <LodPage onNavigate={handleLoaderNavigate} />
      ) : route === 'qr' ? (
        <LoginQrDialog
          device={activeDevice}
          onNavigatePhonePairing={() => setRoute('phone')}
          onLoginSuccess={() => setRoute('chats')}
          onFeedback={handleFeedback}
        />
      ) : route === 'phone' ? (
        <LoginCodeDialog
          device={activeDevice}
          onNavigateQrLogin={() => setRoute('qr')}
          onLoginSuccess={() => setRoute('chats')}
          onFeedback={handleFeedback}
        />
      ) : route === 'updates' ? (
        <UpdatesPage onNavigateTab={handleNavigateTab} />
      ) : route === 'communities' ? (
        <CommunitiesPage
          onBack={handleBackToChats}
          onNavigate={handleNavigate}
          onNavigateTab={handleNavigateTab}
        />
      ) : route === 'calls' ? (
        <CallsPage onNavigateTab={handleNavigateTab} />
      ) : route === 'contact' ? (
        <ContactPage
          onBack={handleBackToChats}
          onSelectContact={handleSelectContact}
          onNavigate={handleNavigate}
        />
      ) : route === 'account' ? (
        <AccountPage
          onBack={() => setRoute('settings')}
          onNavigate={handleNavigate}
        />
      ) : route === 'settings' ? (
        <SettingsPage
          onBack={handleBackToChats}
          onOpenAccount={() => setRoute('account')}
          onOpenDevices={() => setRoute('qr')}
          onLogout={() => setRoute('loader')}
          onNavigate={handleNavigate}
        />
      ) : route === 'scheduled' ? (
        <ScheduledPage
          onBack={handleBackToChats}
          onNavigate={handleNavigate}
        />
      ) : (
        <ChatsPage
          initialJid={selectedChatJid}
          onNavigate={handleNavigate}
          onOpenContact={handleOpenContact}
          onSelectChat={handleSelectChat}
          onNavigateTab={handleNavigateTab}
        />
      )}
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
