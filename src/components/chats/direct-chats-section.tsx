import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listChats, type ChatInfo } from '../../api/chat'
import { chatListQueryKey } from '../../features/chat/device-scope'
import {
  hasChattedActivity,
  isDirectChat,
  sortChatsNewestFirst,
} from '../../features/chat/direct-chats.helpers'
import { useNetInfoOnline } from '../../hooks/use-net-info-online'
import { mergeByKey, readBucket, writeBucket } from '../../lib/device-sync-storage'
import { connectionPlaceholder, trackedQueryFn } from '../../lib/private-query'
import { useConnection } from '../../stores/connection'
import { DirectChatRow } from '../ui/chat/directchatssection/DirectChatRow'

export { ChatAvatar } from '../ui/chat/directchatssection/DirectChatAvatar'
export {
  formatWhatsAppListTime,
  getChatUnreadCount,
  hasChattedActivity,
  isDirectChat,
  sortChatsNewestFirst,
} from '../../features/chat/direct-chats.helpers'

type ChatListQueryData = Awaited<ReturnType<typeof listChats>>

function mergeDirectChats(existing: ChatInfo[], incoming: ChatInfo[]): ChatInfo[] {
  return mergeByKey(
    existing as unknown as Record<string, unknown>[],
    incoming as unknown as Record<string, unknown>[],
    (item) => String(item.jid || '').toLowerCase(),
  ) as unknown as ChatInfo[]
}

export function DirectChatsSection({
  deviceId,
  selectedJid,
  search,
  hasMedia,
  offset,
  limit,
  onSelect,
  onStartChat,
  onCountChange,
}: {
  deviceId: string
  selectedJid: string | null
  search: string
  hasMedia: boolean
  offset: number
  limit: number
  onSelect: (chat: ChatInfo) => void
  onStartChat?: () => void
  onCountChange?: (count: number, rawLength: number) => void
}) {
  const queryClient = useQueryClient()
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const [readJids, setReadJids] = useState<Record<string, boolean>>({})
  const [storedChats, setStoredChats] = useState<ChatInfo[]>([])
  const [hydrated, setHydrated] = useState(false)
  const writeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastSavedFpRef = useRef('')

  const filters = useMemo(() => ({ search, hasMedia, offset }), [search, hasMedia, offset])
  const queryKey = useMemo(
    () => chatListQueryKey(deviceId, filters, connectionId),
    [deviceId, filters, connectionId],
  )

  const schedulePersist = useCallback(
    (list: ChatInfo[]) => {
      const top = list[0]
      const fp = `${list.length}:${top?.jid ?? ''}:${top?.last_message_time ?? ''}:${top?.last_message_text ?? ''}`
      if (fp === lastSavedFpRef.current) return
      lastSavedFpRef.current = fp

      if (writeTimerRef.current) clearTimeout(writeTimerRef.current)
      writeTimerRef.current = setTimeout(() => {
        void writeBucket('chats', deviceId, 'direct', list)
      }, 400)
    },
    [deviceId],
  )

  useEffect(() => {
    let active = true
    lastSavedFpRef.current = ''
    setHydrated(false)

    void readBucket<ChatInfo[]>('chats', deviceId, 'direct', []).then((cached) => {
      if (!active) return
      if (Array.isArray(cached) && cached.length > 0) {
        setStoredChats(cached)
      }
      setHydrated(true)
    })

    return () => {
      active = false
      if (writeTimerRef.current) clearTimeout(writeTimerRef.current)
    }
  }, [deviceId])

  const query = useQuery({
    queryKey,
    queryFn: trackedQueryFn(connectionId, () =>
      listChats(
        {
          search: search || undefined,
          has_media: hasMedia || undefined,
          limit,
          offset,
        },
        deviceId,
      ),
    ),
    enabled: connectionId !== null,
    networkMode: 'offlineFirst',
    refetchOnWindowFocus: networkOnline,
    refetchOnReconnect: true,
    staleTime: 5_000,
    gcTime: 24 * 60 * 60_000,
    notifyOnChangeProps: ['data', 'error'],
    placeholderData: connectionPlaceholder<ChatListQueryData>(connectionId),
  })

  useEffect(() => {
    if (!hydrated || !query.data?.data?.length) return
    setStoredChats((prev) => {
      const next = mergeDirectChats(prev, query.data.data)
      schedulePersist(next)
      return next
    })
  }, [hydrated, query.data?.data, schedulePersist])

  useEffect(() => {
    if (!selectedJid) return
    setReadJids((prev) => (prev[selectedJid] ? prev : { ...prev, [selectedJid]: true }))
  }, [selectedJid])

  const handleSelectChat = (chat: ChatInfo) => {
    setReadJids((prev) => ({ ...prev, [chat.jid]: true }))

    queryClient.setQueryData<ChatListQueryData | undefined>(queryKey, (old) => {
      if (!old?.data) return old
      return {
        ...old,
        data: old.data.map((item: ChatInfo) =>
          item.jid === chat.jid
            ? ({ ...item, unread_count: 0, unreadCount: 0 } as ChatInfo)
            : item,
        ),
      }
    })

    onSelect({ ...chat, unread_count: 0 } as ChatInfo)
  }

  const directChats = useMemo(() => {
    const combined = mergeDirectChats(storedChats, query.data?.data ?? [])
    const filtered = combined.filter(
      (chat) => isDirectChat(chat) && hasChattedActivity(chat),
    )
    return sortChatsNewestFirst(filtered)
  }, [query.data?.data, storedChats])

  useEffect(() => {
    onCountChange?.(directChats.length, query.data?.data.length ?? 0)
  }, [directChats.length, onCountChange, query.data?.data.length])

  return (
    <View style={styles.sectionRoot}>
      <View style={styles.headerRow}>
        <Text maxFontSizeMultiplier={1.15} style={styles.sectionLabel}>
          Chats
        </Text>
        <TouchableOpacity
          style={styles.startChatBtn}
          onPress={() => onStartChat?.()}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Start chat"
        >
          <Text maxFontSizeMultiplier={1.15} style={styles.startChatGlyph}>
            ✉
          </Text>
          <Text maxFontSizeMultiplier={1.15} style={styles.startChatText}>
            Start chat
          </Text>
        </TouchableOpacity>
      </View>

      {directChats.length === 0 ? (
        <Text maxFontSizeMultiplier={1.15} style={styles.emptyText}>
          No active chats yet
        </Text>
      ) : (
        directChats.map((chat) => (
          <DirectChatRow
            key={chat.jid}
            chat={chat}
            deviceId={deviceId}
            isActive={selectedJid === chat.jid}
            isMarkedRead={Boolean(readJids[chat.jid])}
            onSelect={handleSelectChat}
          />
        ))
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  sectionRoot: {
    flexDirection: 'column',
    gap: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 8,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: '#8696a0',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  startChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(37, 211, 102, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  startChatGlyph: {
    fontSize: 12,
    color: '#25d366',
  },
  startChatText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#25d366',
  },
  emptyText: {
    fontSize: 12,
    color: '#8696a0',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
})
