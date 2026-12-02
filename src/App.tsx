import { useEffect, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import type { RegistryDevice } from '@/api/types'
import { LoginCodeDialog } from '@/features/session/login-code-dialog'
import { LoginQrDialog } from '@/features/session/login-qr-dialog'
import { isMessageOrChatEvent, onWsEvent } from '@/lib/events'
import { wsClient } from '@/lib/ws'
import { useConnection } from '@/stores/connection'
import { useDeviceStore } from '@/stores/device'
import AccountPage from '@/pages/account'
import CallsPage from '@/pages/calls'
import ChatsPage from '@/pages/chats'
import CommunitiesPage from '@/pages/communities'
import ContactPage from '@/pages/contact'
import LodPage from '@/pages/loda'
import ScheduledPage from '@/pages/scheduled'
import SettingsPage from '@/pages/settings'
import UpdatesPage from '@/pages/updates'
import MessagingPage from '@/pages/messaging'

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
            toast.warning(deviceId ? `${deviceId}: ${event.message}` : event.message)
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

function useActiveRouteDevice(): RegistryDevice | null {
  const selectedDeviceId = useDeviceStore((s) => s.selectedDeviceId)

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

function QrLoginRouteView() {
  const navigate = useNavigate()
  const device = useActiveRouteDevice()

  return (
    <LoginQrDialog
      device={device}
      onOpenChange={(open) => {
        if (!open) navigate('/', { replace: true })
      }}
    />
  )
}

function CodeLoginRouteView() {
  const navigate = useNavigate()
  const device = useActiveRouteDevice()

  return (
    <LoginCodeDialog
      device={device}
      onOpenChange={(open) => {
        if (!open) navigate('/', { replace: true })
      }}
    />
  )
}

function App() {
  useBootstrap()

  return (
    <Routes>
      <Route path="/" element={<LodPage />} />
      <Route path="/login/qr" element={<QrLoginRouteView />} />
      <Route path="/login/code" element={<CodeLoginRouteView />} />
      <Route path="/chats" element={<ChatsPage />} />
      <Route path="/scheduled" element={<ScheduledPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/contacts" element={<ContactPage />} />
      <Route path="/updates" element={<UpdatesPage />} />
      <Route path="/communities" element={<CommunitiesPage />} />
      <Route path="/calls" element={<CallsPage />} />
      <Route path="/account" element={<AccountPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/messaging" element={<MessagingPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
