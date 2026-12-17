import { useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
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
  const [readJids, setReadJids] = useState<Record<string, boolean>>({})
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
          limit,
          offset,
        },
        deviceId,
      ),
    ),
    enabled: connectionId !== null,
    placeholderData: connectionPlaceholder<ChatListQueryData>(connectionId),
  })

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
    const filtered = (query.data?.data ?? []).filter(
      (chat) => isDirectChat(chat) && hasChattedActivity(chat),
    )
    return sortChatsNewestFirst(filtered)
  }, [query.data?.data])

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

      {query.isLoading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color="#25d366" />
        </View>
      ) : directChats.length === 0 ? (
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
  loadingRow: {
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 12,
    color: '#8696a0',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
})
