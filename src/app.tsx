import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  AppState,
  StyleSheet,
  View,
  type AppStateStatus,
} from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { ChatInfo } from './api/chat'
import type { RegistryDevice } from './api/types'
import { DpScaleView } from './components/shared/dp-scale'
import { LoginCodeDialog } from './features/session/login-code-dialog'
import { LoginQrDialog } from './features/session/login-qr-dialog'
import {
  classifyWsEvent,
  extractEventFields,
  onWsEvent,
  type WsEvent,
} from './lib/events'
import { initOfflineCachePersistence } from './lib/query-client'
import { wsClient } from './lib/ws'
import { useConnection } from './stores/connection'
import { useDeviceStore } from './stores/device'
import AccountPage from './pages/account'
import CallsPage from './pages/calls'
import ChatsPage from './pages/chats'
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
  | 'calls'
  | 'contact'
  | 'account'
  | 'settings'
  | 'scheduled'

export type IncomingSystemNotificationPayload = {
  jid: string
  title: string
  body: string
  messageId: string
}

const LOCAL_UNREAD_STORAGE_PREFIX = '@whatsappweb/local_unread_v2'
const SEEN_MSG_IDS_STORAGE_PREFIX = '@whatsappweb/seen_incoming_ids_v2'

function getScopedStorageKey(prefix: string, deviceId: string | null | undefined): string {
  const cleanId = deviceId?.trim() || 'unassigned'
  return `${prefix}:${cleanId}`
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function extractMessageArray(data: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(data)) {
    return data.map(asRecord).filter((item): item is Record<string, unknown> => item !== null)
  }
  const rec = asRecord(data)
  if (!rec) return []
  const candidate = rec.data ?? rec.messages ?? rec.items
  if (!Array.isArray(candidate)) return []
  return candidate.map(asRecord).filter((item): item is Record<string, unknown> => item !== null)
}

function parseBooleanFlag(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value === 1
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase()
    if (lower === 'true' || lower === '1' || lower === 'yes') return true
    if (lower === 'false' || lower === '0' || lower === 'no') return false
  }
  return null
}

function isIncomingMessageRecord(msg: Record<string, unknown>): boolean {
  const flag = parseBooleanFlag(
    msg.is_from_me ?? msg.isFromMe ?? msg.from_me ?? msg.fromMe,
  )
  return flag === null ? false : !flag
}

function extractMessageIdOrKey(msg: Record<string, unknown>, chatJid: string, index: number): string {
  const strictId = String(
    msg.id ?? msg.message_id ?? msg.messageId ?? msg.stanza_id ?? msg.stanzaId ?? '',
  ).trim()
  if (strictId) return strictId

  const ts = String(msg.timestamp ?? msg.created_at ?? '').trim()
  const sender = String(msg.sender_jid ?? msg.senderJid ?? '').trim()
  const body = String(msg.content ?? msg.text ?? msg.body ?? msg.caption ?? '').trim()
  if (!ts && !body) return ''
  return `fallback:${chatJid}:${sender}:${ts}:${body.slice(0, 32)}:${index}`
}

function extractSenderTitle(msg: Record<string, unknown>, chatJid: string): string {
  const name = String(
    msg.sender_display_name ??
      msg.senderDisplayName ??
      msg.push_name ??
      msg.pushName ??
      msg.display_name ??
      msg.name ??
      '',
  ).trim()
  if (name && !name.includes('@')) return name
  const jid = String(msg.sender_jid ?? msg.senderJid ?? chatJid).trim()
  return jid.split('@')[0]?.split(':')[0] || 'New Message'
}

function extractMessagePreviewText(msg: Record<string, unknown>): string {
  const text = String(
    msg.content ?? msg.text ?? msg.body ?? msg.caption ?? msg.conversation ?? '',
  ).trim()
  if (text) return text
  const media = String(msg.media_type ?? msg.mediaType ?? msg.type ?? '').trim()
  if (
    media &&
    !['text', 'chat', 'conversation', 'reaction', 'protocol'].includes(media.toLowerCase())
  ) {
    return `[${media}]`
  }
  return 'New message'
}

function dispatchAndroidSystemNotification(_payload: IncomingSystemNotificationPayload): void {
  // Inaunganishwa na Native Android Notification module / service
}

function useLightForegroundSync(intervalMs = 1500): void {
  const queryClient = useQueryClient()
  const [appState, setAppState] = useState<AppStateStatus>(
    () => (AppState.currentState || 'active') as AppStateStatus,
  )

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      setAppState((nextState || 'active') as AppStateStatus)
    })
    return () => subscription.remove()
  }, [])

  useEffect(() => {
    if (appState !== 'active') return

    const timer = setInterval(() => {
      const { status } = useConnection.getState()
      const selectedDeviceId = useDeviceStore.getState().selectedDeviceId?.trim()
      if (status !== 'connected' || !selectedDeviceId) return

      const targets: Array<'chat-list' | 'chats' | 'chat-messages' | 'updates'> = [
        'chat-list',
        'chats',
        'chat-messages',
        'updates',
      ]

      for (const rootKey of targets) {
        const isInFlight =
          queryClient.isFetching({
            predicate: (q) =>
              String(q.queryKey[0] ?? '') === rootKey && q.queryKey.includes(selectedDeviceId),
          }) > 0

        if (!isInFlight) {
          void queryClient.invalidateQueries({
            predicate: (q) =>
              String(q.queryKey[0] ?? '') === rootKey && q.queryKey.includes(selectedDeviceId),
            refetchType: 'active',
          })
        }
      }
    }, intervalMs)

    return () => clearInterval(timer)
  }, [appState, intervalMs, queryClient])
}

function patchMessageCollections(
  queryClient: QueryClient,
  deviceId: string,
  chatJid: string,
  updater: (items: unknown[]) => unknown[],
): void {
  const queries = queryClient.getQueriesData<unknown>({
    predicate: (q) => {
      const key = q.queryKey
      if (!Array.isArray(key) || key.length < 3) return false
      const root = String(key[0] ?? '')
      if (root !== 'chat-messages' && root !== 'messages') return false
      const keyDevice = String(key[1] ?? '')
      const keyJid = String(key[2] ?? '')
      return keyDevice === deviceId && (!chatJid || keyJid === chatJid)
    },
  })

  for (const [queryKey, data] of queries) {
    if (Array.isArray(data)) {
      queryClient.setQueryData(queryKey, updater(data))
    } else if (data && typeof data === 'object') {
      const record = data as Record<string, unknown>
      if (Array.isArray(record.messages)) {
        queryClient.setQueryData(queryKey, {
          ...record,
          messages: updater(record.messages),
        })
      } else if (Array.isArray(record.items)) {
        queryClient.setQueryData(queryKey, {
          ...record,
          items: updater(record.items),
        })
      }
    }
  }
}

function patchChatListCollections(
  queryClient: QueryClient,
  deviceId: string,
  chatJid: string,
  patch: Record<string, unknown>,
): void {
  if (!chatJid) return
  const queries = queryClient.getQueriesData<unknown>({
    predicate: (q) => {
      const key = q.queryKey
      if (!Array.isArray(key) || key.length < 2) return false
      const root = String(key[0] ?? '')
      if (root !== 'chats' && root !== 'chat-list') return false
      return String(key[1] ?? '') === deviceId
    },
  })

  for (const [queryKey, data] of queries) {
    const patchArray = (arr: unknown[]) =>
      arr.map((entry) => {
        if (!entry || typeof entry !== 'object') return entry
        const item = entry as Record<string, unknown>
        const jid = String(item.jid ?? item.chat_jid ?? item.id ?? '')
        if (jid !== chatJid) return entry
        return { ...item, ...patch }
      })

    if (Array.isArray(data)) {
      queryClient.setQueryData(queryKey, patchArray(data))
    } else if (data && typeof data === 'object') {
      const record = data as Record<string, unknown>
      if (Array.isArray(record.chats)) {
        queryClient.setQueryData(queryKey, { ...record, chats: patchArray(record.chats) })
      } else if (Array.isArray(record.items)) {
        queryClient.setQueryData(queryKey, { ...record, items: patchArray(record.items) })
      }
    }
  }
}

function routeRealtimeEvent(queryClient: QueryClient, event: WsEvent): void {
  const parsed = extractEventFields(event.result)
  const deviceState = useDeviceStore.getState()
  const activeDeviceId = deviceState.selectedDeviceId?.trim() || null
  const eventDeviceId = parsed.deviceId?.trim() || null

  // Kama event imekuja na deviceId ambayo si ya device iliyochaguliwa sasa, ipuuze (isipokuwa device list)
  if (eventDeviceId && activeDeviceId && eventDeviceId !== activeDeviceId) {
    if (classifyWsEvent(String(event.code)) === 'device') {
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
    }
    return
  }

  // Usichukue activeDeviceId kiotomatiki ikiwa event ina deviceId tofauti au hakuna activeDeviceId
  const targetDeviceId = eventDeviceId || activeDeviceId

  const category = classifyWsEvent(String(event.code))

  switch (event.code) {
    case 'LOGIN_SUCCESS':
    case 'LIST_DEVICES': {
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
      if (targetDeviceId && event.code === 'LOGIN_SUCCESS' && targetDeviceId === activeDeviceId) {
        deviceState.markDevicePaired(targetDeviceId, {
          jid: parsed.chatJid ?? undefined,
          displayName: parsed.displayName ?? undefined,
        })
      }
      if (targetDeviceId) {
        void queryClient.invalidateQueries({
          predicate: (q) => q.queryKey.includes(targetDeviceId),
        })
      }
      return
    }
    case 'DEVICE_LOGGED_OUT': {
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
      if (targetDeviceId && targetDeviceId === activeDeviceId) {
        deviceState.markDeviceUnpaired(targetDeviceId)
      }
      return
    }
    case 'DEVICE_REMOVED': {
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
      if (targetDeviceId && targetDeviceId === activeDeviceId) {
        deviceState.removeDeviceMeta(targetDeviceId)
      }
      return
    }
    case 'DEVICE_STREAM_REPLACED':
    case 'DEVICE_TEMPORARY_BAN':
    case 'DEVICE_REACHOUT_TIMELOCK': {
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
      if (eventDeviceId && activeDeviceId && eventDeviceId !== activeDeviceId) {
        return
      }
      const label = targetDeviceId ? `${targetDeviceId}: ${event.message}` : event.message
      Alert.alert('Device Notice', label)
      return
    }
    default:
      break
  }

  if (!targetDeviceId || !activeDeviceId || targetDeviceId !== activeDeviceId) return

  switch (category) {
    case 'sync': {
      void queryClient.invalidateQueries({
        predicate: (q) => {
          const root = String(q.queryKey[0] ?? '')
          return (
            ['chats', 'chat-list', 'chat-messages', 'updates', 'contacts', 'devices'].includes(
              root,
            ) && q.queryKey.includes(targetDeviceId)
          )
        },
      })
      break
    }
    case 'message': {
      if (parsed.chatJid && parsed.raw) {
        patchMessageCollections(queryClient, targetDeviceId, parsed.chatJid, (items) => {
          const id = parsed.messageId
          const exists = id
            ? items.some((m) => {
                if (!m || typeof m !== 'object') return false
                const rec = m as Record<string, unknown>
                return String(rec.id ?? rec.message_id ?? '') === id
              })
            : false
          if (exists) {
            return items.map((m) => {
              if (!m || typeof m !== 'object') return m
              const rec = m as Record<string, unknown>
              return String(rec.id ?? rec.message_id ?? '') === id
                ? { ...rec, ...parsed.raw }
                : m
            })
          }
          return [...items, parsed.raw]
        })

        patchChatListCollections(queryClient, targetDeviceId, parsed.chatJid, {
          last_message: parsed.raw,
          updated_at: parsed.timestamp ?? Date.now(),
        })
      }

      void queryClient.invalidateQueries({
        predicate: (q) => {
          const root = String(q.queryKey[0] ?? '')
          if (!['chats', 'chat-list', 'chat-messages', 'chat-last-sender-preview'].includes(root)) {
            return false
          }
          if (!q.queryKey.includes(targetDeviceId)) return false
          if (parsed.chatJid && (root === 'chat-messages' || root === 'chat-last-sender-preview')) {
            return q.queryKey.includes(parsed.chatJid)
          }
          return true
        },
      })
      break
    }
    case 'edit': {
      if (parsed.chatJid && parsed.messageId) {
        patchMessageCollections(queryClient, targetDeviceId, parsed.chatJid, (items) =>
          items.map((m) => {
            if (!m || typeof m !== 'object') return m
            const rec = m as Record<string, unknown>
            const mid = String(rec.id ?? rec.message_id ?? '')
            if (mid !== parsed.messageId) return m
            return {
              ...rec,
              ...(parsed.raw ?? {}),
              edited: true,
              edited_at: parsed.timestamp ?? Date.now(),
            }
          }),
        )
      }
      void queryClient.invalidateQueries({
        predicate: (q) =>
          ['chat-messages', 'chats', 'chat-list'].includes(String(q.queryKey[0] ?? '')) &&
          q.queryKey.includes(targetDeviceId),
      })
      break
    }
    case 'delete': {
      if (parsed.chatJid && parsed.messageId) {
        patchMessageCollections(queryClient, targetDeviceId, parsed.chatJid, (items) =>
          items.map((m) => {
            if (!m || typeof m !== 'object') return m
            const rec = m as Record<string, unknown>
            const mid = String(rec.id ?? rec.message_id ?? '')
            if (mid !== parsed.messageId) return m
            return {
              ...rec,
              deleted: true,
              revoked: true,
              body: '',
              text: '',
            }
          }),
        )
      }
      void queryClient.invalidateQueries({
        predicate: (q) =>
          ['chat-messages', 'chats', 'chat-list', 'chat-last-sender-preview'].includes(
            String(q.queryKey[0] ?? ''),
          ) && q.queryKey.includes(targetDeviceId),
      })
      break
    }
    case 'reaction': {
      if (parsed.chatJid && parsed.messageId) {
        patchMessageCollections(queryClient, targetDeviceId, parsed.chatJid, (items) =>
          items.map((m) => {
            if (!m || typeof m !== 'object') return m
            const rec = m as Record<string, unknown>
            const mid = String(rec.id ?? rec.message_id ?? '')
            if (mid !== parsed.messageId) return m
            return {
              ...rec,
              reaction: parsed.reaction,
              reactions: parsed.reaction
                ? [...(Array.isArray(rec.reactions) ? rec.reactions : []), parsed.reaction]
                : rec.reactions,
            }
          }),
        )
      }
      void queryClient.invalidateQueries({
        predicate: (q) =>
          String(q.queryKey[0] ?? '') === 'chat-messages' && q.queryKey.includes(targetDeviceId),
      })
      break
    }
    case 'receipt': {
      if (parsed.chatJid && parsed.receiptState) {
        patchMessageCollections(queryClient, targetDeviceId, parsed.chatJid, (items) =>
          items.map((m) => {
            if (!m || typeof m !== 'object') return m
            const rec = m as Record<string, unknown>
            const mid = String(rec.id ?? rec.message_id ?? '')
            if (parsed.messageId && mid !== parsed.messageId) return m
            return {
              ...rec,
              receipt: parsed.receiptState,
              status: parsed.receiptState,
            }
          }),
        )
      }
      void queryClient.invalidateQueries({
        predicate: (q) =>
          ['chat-messages', 'chats', 'chat-list'].includes(String(q.queryKey[0] ?? '')) &&
          q.queryKey.includes(targetDeviceId),
      })
      break
    }
    case 'presence': {
      if (parsed.chatJid && parsed.presenceState) {
        const presenceQueries = queryClient.getQueriesData<unknown>({
          predicate: (q) =>
            String(q.queryKey[0] ?? '') === 'chat-presence' &&
            q.queryKey.includes(targetDeviceId) &&
            q.queryKey.includes(parsed.chatJid),
        })
        for (const [qk] of presenceQueries) {
          queryClient.setQueryData(qk, {
            jid: parsed.chatJid,
            state: parsed.presenceState,
            updatedAt: parsed.timestamp ?? Date.now(),
          })
        }
        patchChatListCollections(queryClient, targetDeviceId, parsed.chatJid, {
          presence: parsed.presenceState,
          is_typing:
            parsed.presenceState === 'typing' || parsed.presenceState === 'recording',
        })
      }
      break
    }
    case 'avatar': {
      if (parsed.chatJid) {
        if (parsed.avatarUrl) {
          const avatarQueries = queryClient.getQueriesData<unknown>({
            predicate: (q) =>
              String(q.queryKey[0] ?? '') === 'chat-avatar' &&
              q.queryKey.includes(targetDeviceId) &&
              q.queryKey.includes(parsed.chatJid),
          })
          for (const [qk] of avatarQueries) {
            queryClient.setQueryData(qk, parsed.avatarUrl)
          }
          patchChatListCollections(queryClient, targetDeviceId, parsed.chatJid, {
            avatar_url: parsed.avatarUrl,
            profile_picture: parsed.avatarUrl,
          })
        }
        void queryClient.invalidateQueries({
          predicate: (q) =>
            String(q.queryKey[0] ?? '') === 'chat-avatar' &&
            q.queryKey.includes(targetDeviceId) &&
            q.queryKey.includes(parsed.chatJid),
        })
      }
      break
    }
    case 'profile': {
      if (parsed.chatJid && parsed.displayName) {
        patchChatListCollections(queryClient, targetDeviceId, parsed.chatJid, {
          name: parsed.displayName,
          display_name: parsed.displayName,
          ...(parsed.avatarUrl ? { avatar_url: parsed.avatarUrl } : {}),
        })
      }
      void queryClient.invalidateQueries({
        predicate: (q) =>
          ['contacts', 'chats', 'chat-list', 'chat-avatar'].includes(
            String(q.queryKey[0] ?? ''),
          ) && q.queryKey.includes(targetDeviceId),
      })
      break
    }
    case 'updates': {
      void queryClient.invalidateQueries({
        predicate: (q) =>
          String(q.queryKey[0] ?? '') === 'updates' && q.queryKey.includes(targetDeviceId),
      })
      break
    }
    case 'chat': {
      if (parsed.chatJid && parsed.raw) {
        patchChatListCollections(queryClient, targetDeviceId, parsed.chatJid, parsed.raw)
      }
      void queryClient.invalidateQueries({
        predicate: (q) =>
          ['chats', 'chat-list'].includes(String(q.queryKey[0] ?? '')) &&
          q.queryKey.includes(targetDeviceId),
      })
      break
    }
    default:
      break
  }
}

function useBootstrap() {
  const queryClient = useQueryClient()

  useLightForegroundSync(1500)

  useEffect(() => {
    initOfflineCachePersistence()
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
        routeRealtimeEvent(queryClient, event)
      }),
    [queryClient],
  )
}

function useLocalBadgeStore(
  route: AppRoute,
  selectedChatJid: string | undefined,
  activeDeviceId: string | null,
) {
  const queryClient = useQueryClient()
  const [localUnread, setLocalUnread] = useState<Record<string, number>>({})
  const [storageHydrated, setStorageHydrated] = useState(false)

  const seenMsgIdsRef = useRef<Set<string>>(new Set())
  const baselineReadyRef = useRef<boolean>(false)
  const baselineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const unreadKey = useMemo(
    () => getScopedStorageKey(LOCAL_UNREAD_STORAGE_PREFIX, activeDeviceId),
    [activeDeviceId],
  )
  const seenKey = useMemo(
    () => getScopedStorageKey(SEEN_MSG_IDS_STORAGE_PREFIX, activeDeviceId),
    [activeDeviceId],
  )

  const persistUnread = useCallback(
    (nextUnread: Record<string, number>) => {
      void AsyncStorage.setItem(unreadKey, JSON.stringify(nextUnread)).catch(() => {})
    },
    [unreadKey],
  )

  const persistSeenIds = useCallback(
    (idsSet: Set<string>) => {
      const trimmed = Array.from(idsSet).slice(-1500)
      void AsyncStorage.setItem(seenKey, JSON.stringify(trimmed)).catch(() => {})
    },
    [seenKey],
  )

  useEffect(() => {
    let active = true
    setStorageHydrated(false)
    baselineReadyRef.current = false
    seenMsgIdsRef.current = new Set()
    setLocalUnread({})

    if (baselineTimerRef.current) {
      clearTimeout(baselineTimerRef.current)
      baselineTimerRef.current = null
    }

    void (async () => {
      try {
        const [rawUnread, rawSeen] = await Promise.all([
          AsyncStorage.getItem(unreadKey),
          AsyncStorage.getItem(seenKey),
        ])
        if (!active) return

        if (rawUnread) {
          const parsed = JSON.parse(rawUnread) as Record<string, unknown>
          const clean: Record<string, number> = {}
          for (const [jid, val] of Object.entries(parsed)) {
            const num = typeof val === 'number' ? val : Number(val)
            if (jid && Number.isFinite(num) && num > 0) {
              clean[jid] = Math.floor(num)
            }
          }
          setLocalUnread(clean)
        }

        if (rawSeen) {
          const arr = JSON.parse(rawSeen) as unknown[]
          if (Array.isArray(arr)) {
            for (const item of arr) {
              const id = String(item ?? '').trim()
              if (id) seenMsgIdsRef.current.add(id)
            }
          }
        }
      } catch {
        // ignore storage read error
      } finally {
        if (active) {
          setStorageHydrated(true)
          baselineTimerRef.current = setTimeout(() => {
            baselineReadyRef.current = true
          }, 900)
        }
      }
    })()

    return () => {
      active = false
      if (baselineTimerRef.current) {
        clearTimeout(baselineTimerRef.current)
      }
    }
  }, [seenKey, unreadKey])

  const clearBadge = useCallback(
    (jid: string) => {
      if (!jid) return
      setLocalUnread((prev) => {
        if (!prev[jid]) return prev
        const next = { ...prev }
        delete next[jid]
        persistUnread(next)
        return next
      })
    },
    [persistUnread],
  )

  useEffect(() => {
    if (route === 'chats' && selectedChatJid) {
      clearBadge(selectedChatJid)
    }
  }, [clearBadge, route, selectedChatJid])

  useEffect(() => {
    if (!storageHydrated || !activeDeviceId) return

    const scanIncomingMessages = () => {
      const increments: Record<string, number> = {}
      const queuedNotifications: IncomingSystemNotificationPayload[] = []
      let sawNewId = false

      const msgQueries = queryClient.getQueriesData<unknown>({
        predicate: (q) => {
          const root = String(q.queryKey[0] ?? '')
          return (
            (root === 'chat-messages' || root === 'messages') &&
            q.queryKey.length >= 3 &&
            String(q.queryKey[1] ?? '') === activeDeviceId
          )
        },
      })

      for (const [key, data] of msgQueries) {
        const qKey = key as unknown[]
        const chatJid = String(qKey[2] ?? '').trim()
        if (!chatJid) continue

        const msgs = extractMessageArray(data)
        const isViewingThisChat = route === 'chats' && selectedChatJid === chatJid

        for (let i = 0; i < msgs.length; i++) {
          const msg = msgs[i]
          const msgKey = extractMessageIdOrKey(msg, chatJid, i)
          if (!msgKey) continue

          const uniqueKey = `${activeDeviceId}::${chatJid}::${msgKey}`
          if (seenMsgIdsRef.current.has(uniqueKey)) continue

          seenMsgIdsRef.current.add(uniqueKey)
          sawNewId = true

          if (!baselineReadyRef.current) continue
          if (!isIncomingMessageRecord(msg)) continue
          if (isViewingThisChat) continue

          increments[chatJid] = (increments[chatJid] ?? 0) + 1
          queuedNotifications.push({
            jid: chatJid,
            messageId: msgKey,
            title: extractSenderTitle(msg, chatJid),
            body: extractMessagePreviewText(msg),
          })
        }
      }

      if (sawNewId) {
        persistSeenIds(seenMsgIdsRef.current)
      }

      const addedJids = Object.keys(increments)
      if (addedJids.length > 0) {
        setLocalUnread((prev) => {
          const next = { ...prev }
          for (const jid of addedJids) {
            next[jid] = (next[jid] ?? 0) + increments[jid]
          }
          persistUnread(next)
          return next
        })
      }

      for (const item of queuedNotifications) {
        dispatchAndroidSystemNotification(item)
      }
    }

    scanIncomingMessages()
    const unsubscribeCache = queryClient.getQueryCache().subscribe(() => {
      scanIncomingMessages()
    })
    return () => unsubscribeCache()
  }, [
    activeDeviceId,
    persistSeenIds,
    persistUnread,
    queryClient,
    route,
    selectedChatJid,
    storageHydrated,
  ])

  return {
    localUnread,
    clearBadge,
  }
}

export function useActiveRouteDevice(): RegistryDevice | null {
  const selectedDeviceId = useDeviceStore(
    (state: { selectedDeviceId: string | null }) => state.selectedDeviceId,
  )
  const pairedMeta = useDeviceStore((state) =>
    selectedDeviceId ? state.pairedDevices[selectedDeviceId] : undefined,
  )

  return useMemo(() => {
    if (!selectedDeviceId) return null
    const isLinked = Boolean(pairedMeta?.isPaired || pairedMeta?.lastKnownLoggedIn)
    return {
      id: selectedDeviceId,
      display_name: pairedMeta?.displayName || selectedDeviceId,
      jid: pairedMeta?.jid || '',
      connected: isLinked,
      logged_in: isLinked,
      state: isLinked ? 'logged_in' : 'disconnected',
      created_at: '',
    } as unknown as RegistryDevice
  }, [pairedMeta, selectedDeviceId])
}

export function AppView() {
  useBootstrap()

  const activeDevice = useActiveRouteDevice()
  const [route, setRoute] = useState<AppRoute>('loader')
  const [selectedChatJid, setSelectedChatJid] = useState<string | undefined>(undefined)

  const { localUnread, clearBadge } = useLocalBadgeStore(
    route,
    selectedChatJid,
    activeDevice?.id ?? null,
  )

  const handleLoaderNavigate = useCallback(
    (target: '/chats' | '/login/qr') => {
      const currentDeviceId = useDeviceStore.getState().selectedDeviceId?.trim()
      if (target === '/chats' && !currentDeviceId) {
        // Kama hakuna device iliyohifadhiwa kwenye simu ya mtumiaji huyu, usimwingize kwenye chats za server
        setRoute('qr')
        return
      }
      setRoute(target === '/chats' ? 'chats' : 'qr')
    },
    [],
  )

  const handleFeedback = useCallback((message: string, variant: 'success' | 'error') => {
    Alert.alert(variant === 'success' ? 'Success' : 'Notice', message)
  }, [])

  const handleSelectChat = useCallback(
    (chat: ChatInfo) => {
      setSelectedChatJid(chat.jid)
      clearBadge(chat.jid)
    },
    [clearBadge],
  )

  const handleOpenContact = useCallback(() => {
    setRoute('contact')
  }, [])

  const handleNavigateTab = useCallback((tab: 'chats' | 'updates' | 'calls') => {
    setRoute(tab)
  }, [])

  const handleNavigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute)
  }, [])

  const handleBackToChats = useCallback(() => {
    setRoute('chats')
  }, [])

  const handleSelectContact = useCallback(
    (jid: string) => {
      setSelectedChatJid(jid)
      clearBadge(jid)
      setRoute('chats')
    },
    [clearBadge],
  )

  return (
    <View style={styles.container}>
      <DpScaleView style={styles.scaleFrame}>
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
            localUnread={localUnread}
            onClearUnread={clearBadge}
            onNavigate={handleNavigate}
            onOpenContact={handleOpenContact}
            onSelectChat={handleSelectChat}
            onNavigateTab={handleNavigateTab}
          />
        )}
      </DpScaleView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b141a',
    overflow: 'hidden',
  },
  scaleFrame: {
    flex: 1,
  },
})

export default AppView
