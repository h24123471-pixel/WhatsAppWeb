import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive } from 'lucide-react-native'
import {
  listChats,
  normalizeChatUnreadCount,
  type ChatInfo,
} from '../../api/chat'
import {
  CHAT_PAGE_SIZE,
  isChatArchived,
  isDirectOrGroupChat,
  isSameChatJid,
  lookupFreshIncomingForJid,
  lookupLocalUnreadForJid,
  parseWsIncomingForList,
  sortChatsNewestFirst,
} from '../../features/chat/chat-list.helpers'
import { chatListQueryKey } from '../../features/chat/device-scope'
import { useNetInfoOnline } from '../../hooks/use-net-info-online'
import {
  mergeByKey,
  readBucket,
  writeBucket,
} from '../../lib/device-sync-storage'
import { classifyWsEvent, onWsEvent } from '../../lib/events'
import { isZeroTime } from '../../lib/format'
import { trackedQueryFn } from '../../lib/private-query'
import { useConnection } from '../../stores/connection'
import { ChatListFilters } from '../ui/chat/chatlistpane/ChatListFilters'
import { ChatListRow } from '../ui/chat/chatlistpane/ChatListRow'
import { ChatListSkeleton } from '../ui/chat/chatlistpane/ChatListSkeleton'

export {
  AVATAR_PALETTE,
  CHAT_PAGE_SIZE,
  avatarStyleFor,
  cleanJidOrPhone,
  formatPreviewKind,
  hashSeed,
  isGroupJid,
  isSameChatJid,
} from '../../features/chat/chat-list.helpers'
export { ChatAvatar } from '../ui/chat/chatlistpane/ChatAvatar'

type ChatListQueryData = Awaited<ReturnType<typeof listChats>>

function getChatUnreadCount(chat: ChatInfo): number {
  return normalizeChatUnreadCount(chat)
}

function hasChattedActivity(chat: ChatInfo): boolean {
  const raw = chat as ChatInfo & {
    last_message?: unknown
  }
  const hasTime = Boolean(chat.last_message_time) && !isZeroTime(chat.last_message_time)
  const hasUnread = getChatUnreadCount(chat) > 0
  const hasLastMsg = Boolean(raw.last_message) || Boolean(chat.last_message_text?.trim())
  return hasTime || hasUnread || hasLastMsg
}

function mergeChatLists(existing: ChatInfo[], incoming: ChatInfo[]): ChatInfo[] {
  return mergeByKey(
    existing as unknown as Record<string, unknown>[],
    incoming as unknown as Record<string, unknown>[],
    (c) => String(c.jid || '').toLowerCase(),
  ) as unknown as ChatInfo[]
}

export function getTotalUnreadChatsCount(
  chats: ChatInfo[],
  archivedJids: Record<string, boolean> = {},
  readJids: Record<string, boolean> = {},
  localUnread: Record<string, number> = {},
): number {
  return chats.reduce((sum, chat) => {
    if (!isDirectOrGroupChat(chat) || !hasChattedActivity(chat)) return sum
    if (isChatArchived(chat, archivedJids)) return sum
    if (readJids[chat.jid]) return sum
    const localCount = lookupLocalUnreadForJid(localUnread, chat.jid)
    return sum + (localCount > 0 ? 1 : 0)
  }, 0)
}

export function ConnectedChatList({
  deviceId,
  selectedJid,
  onSelect,
  showSearch,
  selectedJids = [],
  onToggleSelect,
  pinnedMap = {},
  archivedJids = {},
  localUnread = {},
  onClearUnread,
  viewingArchived = false,
  onOpenArchived,
  onArchivedCountChange,
}: {
  deviceId: string
  selectedJid: string | null
  onSelect: (chat: ChatInfo) => void
  showSearch: boolean
  selectedJids?: string[]
  onToggleSelect?: (jid: string) => void
  pinnedMap?: Record<string, boolean>
  archivedJids?: Record<string, boolean>
  localUnread?: Record<string, number>
  onClearUnread?: (jid: string) => void
  viewingArchived?: boolean
  onOpenArchived?: () => void
  onArchivedCountChange?: (count: number) => void
}) {
  const queryClient = useQueryClient()
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const selectedJidRef = useRef<string | null>(selectedJid)
  selectedJidRef.current = selectedJid
  const writeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastSavedFpRef = useRef('')

  const [search, setSearch] = useState('')
  const [hasMedia, setHasMedia] = useState(false)
  const [offset] = useState(0)
  const [readJids, setReadJids] = useState<Record<string, boolean>>({})
  const [freshIncomingMap, setFreshIncomingMap] = useState<Record<string, number>>({})
  const [nowMs, setNowMs] = useState<number>(() => Date.now())
  const [storedChats, setStoredChats] = useState<ChatInfo[]>([])
  const [isStorageHydrated, setIsStorageHydrated] = useState(false)

  const selectedSet = useMemo(() => new Set(selectedJids), [selectedJids])
  const selectionMode = selectedSet.size > 0

  const schedulePersistChats = useCallback(
    (list: ChatInfo[]) => {
      const top = list[0]
      const fp = `${list.length}:${top?.jid ?? ''}:${top?.last_message_time ?? ''}:${top?.last_message_text ?? ''}`
      if (fp === lastSavedFpRef.current) return
      lastSavedFpRef.current = fp

      if (writeTimerRef.current) clearTimeout(writeTimerRef.current)
      writeTimerRef.current = setTimeout(() => {
        void writeBucket('chats', deviceId, 'list', list)
      }, 400)
    },
    [deviceId],
  )

  const filters = useMemo(() => ({ search, hasMedia, offset }), [search, hasMedia, offset])
  const queryKey = useMemo(
    () => chatListQueryKey(deviceId, filters, connectionId),
    [deviceId, filters, connectionId],
  )

  const query = useQuery({
    queryKey,
    queryFn: trackedQueryFn(connectionId, () =>
      listChats(
        {
          search: search || undefined,
          has_media: hasMedia || undefined,
          limit: CHAT_PAGE_SIZE,
          offset,
        },
        deviceId,
      ),
    ),
    enabled: connectionId !== null,
    networkMode: 'offlineFirst',
    refetchInterval: networkOnline ? 1000 : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: networkOnline,
    refetchOnReconnect: true,
    staleTime: 1_000,
    gcTime: 24 * 60 * 60_000,
  })

  // 1. Pakia orodha ya chats iliyohifadhiwa kwenye simu
  useEffect(() => {
    let active = true
    lastSavedFpRef.current = ''
    setIsStorageHydrated(false)

    void readBucket<ChatInfo[]>('chats', deviceId, 'list', []).then((cached) => {
      if (!active) return
      setStoredChats(cached)
      setIsStorageHydrated(true)
    })

    return () => {
      active = false
      if (writeTimerRef.current) clearTimeout(writeTimerRef.current)
    }
  }, [deviceId])

  // 2. Unganisha data mpya ya server na ya simu bila kufuta historia
  useEffect(() => {
    if (!isStorageHydrated || !query.data?.data) return
    const incoming = query.data.data
    if (incoming.length === 0) return

    setStoredChats((prev) => {
      const next = mergeChatLists(prev, incoming)
      schedulePersistChats(next)
      return next
    })
  }, [isStorageHydrated, query.data?.data, schedulePersistChats])

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now())
    }, 15_000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    for (const [jid, count] of Object.entries(localUnread)) {
      if ((count ?? 0) > 0) {
        setFreshIncomingMap((prev) => (prev[jid] ? prev : { ...prev, [jid]: Date.now() }))
      }
    }
  }, [localUnread])

  useEffect(() => {
    return onWsEvent((event) => {
      const category = classifyWsEvent(String(event.code || ''))
      if (category !== 'message' && category !== 'chat') return

      const incoming = parseWsIncomingForList(event)
      if (incoming) {
        const currentSelectedJid = selectedJidRef.current
        const isCurrentlyOpen =
          Boolean(currentSelectedJid) && isSameChatJid(incoming.chatJid, currentSelectedJid)

        if (!incoming.isFromMe && !isCurrentlyOpen) {
          const receivedAt = Date.now()
          setNowMs(receivedAt)
          setFreshIncomingMap((prev) => ({ ...prev, [incoming.chatJid]: receivedAt }))
          setReadJids((prev) => {
            if (!prev[incoming.chatJid]) return prev
            const next = { ...prev }
            delete next[incoming.chatJid]
            return next
          })
        }

        queryClient.setQueryData<ChatListQueryData | undefined>(queryKey, (old) => {
          if (!old?.data) return old
          return {
            ...old,
            data: old.data.map((item) => {
              if (!isSameChatJid(item.jid, incoming.chatJid)) return item
              return {
                ...item,
                last_message_time: incoming.timestampIso || item.last_message_time,
                ...(incoming.previewText ? { last_message_text: incoming.previewText } : {}),
              }
            }),
          }
        })

        setStoredChats((prev) => {
          const updated = prev.map((item) => {
            if (!isSameChatJid(item.jid, incoming.chatJid)) return item
            return {
              ...item,
              last_message_time: incoming.timestampIso || item.last_message_time,
              ...(incoming.previewText ? { last_message_text: incoming.previewText } : {}),
            }
          })
          schedulePersistChats(updated)
          return updated
        })
      }

      void queryClient.invalidateQueries({
        queryKey: ['chat-list', deviceId],
      })
    })
  }, [deviceId, queryClient, queryKey, schedulePersistChats])

  useEffect(() => {
    if (!selectedJid) return
    onClearUnread?.(selectedJid)
    setReadJids((prev) => (prev[selectedJid] ? prev : { ...prev, [selectedJid]: true }))
    setFreshIncomingMap((prev) => {
      if (!prev[selectedJid]) return prev
      const next = { ...prev }
      delete next[selectedJid]
      return next
    })
  }, [onClearUnread, selectedJid])

  const handleSelectChat = (chat: ChatInfo) => {
    onClearUnread?.(chat.jid)
    setReadJids((prev) => ({ ...prev, [chat.jid]: true }))
    setFreshIncomingMap((prev) => {
      if (!prev[chat.jid]) return prev
      const next = { ...prev }
      delete next[chat.jid]
      return next
    })
    onSelect({ ...chat, unread_count: 0, unreadCount: 0, unread: 0 })
  }

  const activeAndArchived = useMemo(() => {
    const combined = mergeChatLists(storedChats, query.data?.data ?? [])
    const base = combined.filter(
      (chat) => isDirectOrGroupChat(chat) && hasChattedActivity(chat),
    )
    const archived = sortChatsNewestFirst(
      base.filter((chat) => isChatArchived(chat, archivedJids)),
      pinnedMap,
    )
    const active = sortChatsNewestFirst(
      base.filter((chat) => !isChatArchived(chat, archivedJids)),
      pinnedMap,
    )
    return { active, archived }
  }, [storedChats, query.data?.data, archivedJids, pinnedMap])

  useEffect(() => {
    onArchivedCountChange?.(activeAndArchived.archived.length)
  }, [activeAndArchived.archived.length, onArchivedCountChange])

  const visibleChats = viewingArchived ? activeAndArchived.archived : activeAndArchived.active

  return (
    <View style={styles.root}>
      {showSearch || search.length > 0 || hasMedia ? (
        <ChatListFilters
          search={search}
          onChangeSearch={setSearch}
          hasMedia={hasMedia}
          onChangeHasMedia={setHasMedia}
        />
      ) : null}

      <ScrollView
        style={styles.listScroll}
        contentContainerStyle={styles.listScrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {!viewingArchived && activeAndArchived.archived.length > 0 ? (
          <TouchableOpacity
            style={styles.archivedRow}
            onPress={() => onOpenArchived?.()}
            activeOpacity={0.75}
          >
            <View style={styles.archivedLeft}>
              <Archive size={16} color="#8696a0" strokeWidth={2} />
              <Text style={styles.archivedLabel}>Archived</Text>
            </View>
            <Text style={styles.archivedCount}>{activeAndArchived.archived.length}</Text>
          </TouchableOpacity>
        ) : null}

        {!isStorageHydrated && query.isLoading && !query.data ? (
          <ChatListSkeleton count={12} />
        ) : visibleChats.length === 0 ? (
          <Text style={styles.emptyText}>
            {viewingArchived ? 'No archived chats' : 'No active chats yet'}
          </Text>
        ) : (
          visibleChats.map((chat) => (
            <ChatListRow
              key={chat.jid}
              chat={chat}
              deviceId={deviceId}
              isActive={isSameChatJid(selectedJid, chat.jid)}
              isMarkedRead={Boolean(readJids[chat.jid])}
              localUnreadCount={lookupLocalUnreadForJid(localUnread, chat.jid)}
              freshIncomingAt={lookupFreshIncomingForJid(freshIncomingMap, chat.jid)}
              nowMs={nowMs}
              isSelected={selectedSet.has(chat.jid)}
              isPinned={Boolean(pinnedMap[chat.jid])}
              selectionMode={selectionMode}
              onSelect={handleSelectChat}
              onToggleSelect={(jid) => onToggleSelect?.(jid)}
            />
          ))
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#0b141a',
    gap: 6,
  },
  listScroll: {
    flex: 1,
  },
  listScrollContent: {
    paddingBottom: 88,
  },
  archivedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(233, 237, 239, 0.05)',
  },
  archivedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  archivedLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#e9edef',
  },
  archivedCount: {
    fontSize: 12,
    fontWeight: '600',
    color: '#25d366',
  },
  emptyText: {
    padding: 24,
    textAlign: 'center',
    fontSize: 12.5,
    color: '#8696a0',
  },
})
