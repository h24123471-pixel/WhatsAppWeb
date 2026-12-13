import { useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listChats, type ChatInfo } from '../../api/chat'
import { getUserAvatar } from '../../api/user'
import { chatListQueryKey } from '../../features/chat/device-scope'
import { chatDisplayName } from '../../features/chat/display-name'
import { isZeroTime } from '../../lib/format'
import { connectionPlaceholder, trackedQueryFn } from '../../lib/private-query'
import { useConnection } from '../../stores/connection'

type ChatListQueryData = Awaited<ReturnType<typeof listChats>>

const AVATAR_PALETTE = [
  { bg: '#81c784', color: '#0a3312' },
  { bg: '#ce93d8', color: '#2d0b36' },
  { bg: '#ffb74d', color: '#3d2200' },
  { bg: '#ff8a65', color: '#3b1005' },
  { bg: '#ffd54f', color: '#3b2c00' },
  { bg: '#e57373', color: '#3b0a0a' },
]

function avatarStyleFor(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  const item = AVATAR_PALETTE[hash % AVATAR_PALETTE.length]
  return { backgroundColor: item.bg, color: item.color }
}

export function isDirectChat(chat: ChatInfo): boolean {
  return chat.jid.toLowerCase().endsWith('@s.whatsapp.net')
}

export function getChatUnreadCount(chat: ChatInfo): number {
  const raw = chat as ChatInfo & {
    unread_count?: number
    unreadCount?: number
  }
  const count = raw.unread_count ?? raw.unreadCount
  return typeof count === 'number' && Number.isFinite(count) && count > 0
    ? Math.floor(count)
    : 0
}

export function hasChattedActivity(chat: ChatInfo): boolean {
  const raw = chat as ChatInfo & {
    last_message?: unknown
    last_message_text?: string
  }
  const hasTime = Boolean(chat.last_message_time) && !isZeroTime(chat.last_message_time)
  const hasUnread = getChatUnreadCount(chat) > 0
  const hasLastMsg = Boolean(raw.last_message) || Boolean(raw.last_message_text?.trim())
  return hasTime || hasUnread || hasLastMsg
}

export function sortChatsNewestFirst(chats: ChatInfo[]): ChatInfo[] {
  return [...chats].sort((a, b) => {
    const timeA =
      a.last_message_time && !isZeroTime(a.last_message_time)
        ? new Date(a.last_message_time).getTime()
        : 0
    const timeB =
      b.last_message_time && !isZeroTime(b.last_message_time)
        ? new Date(b.last_message_time).getTime()
        : 0
    return timeB - timeA
  })
}

export function formatWhatsAppListTime(timestamp: string | undefined): string {
  if (!timestamp || isZeroTime(timestamp)) return ''
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfMsgDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const diffDays = Math.round((startOfToday - startOfMsgDay) / 86_400_000)

  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')

  if (diffDays === 0) return `${hh}:${mm}`
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) {
    return date.toLocaleDateString(undefined, { weekday: 'short' })
  }
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  })
}

export function ChatAvatar({
  chat,
  deviceId,
  size = 42,
  style,
}: {
  chat: ChatInfo
  deviceId: string
  size?: number
  style?: StyleProp<ViewStyle>
}) {
  const title = chatDisplayName(chat)
  const initial = title.slice(0, 1).toUpperCase() || '?'
  const connectionId = useConnection((state) => state.connectionId)
  const palette = avatarStyleFor(chat.jid)

  const avatarQuery = useQuery({
    queryKey: ['chat-avatar', deviceId, chat.jid, connectionId],
    queryFn: trackedQueryFn(connectionId, () => getUserAvatar({ phone: chat.jid }, deviceId)),
    enabled: connectionId !== null && Boolean(chat.jid),
    retry: false,
    staleTime: 5 * 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getUserAvatar>>>(connectionId),
  })

  const avatarUrl = avatarQuery.data?.url

  return (
    <View
      style={[
        styles.avatarCircle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: palette.backgroundColor,
        },
        style,
      ]}
    >
      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.avatarImage} resizeMode="cover" />
      ) : (
        <Text
          maxFontSizeMultiplier={1.15}
          style={[
            styles.avatarInitial,
            { color: palette.color, fontSize: Math.max(12, size * 0.4) },
          ]}
        >
          {initial}
        </Text>
      )}
    </View>
  )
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
        directChats.map((chat) => {
          const title = chatDisplayName(chat)
          const isActive = selectedJid === chat.jid
          const rawUnread = getChatUnreadCount(chat)
          const unreadCount = isActive || readJids[chat.jid] ? 0 : rawUnread
          const hasUnread = unreadCount > 0
          const raw = chat as ChatInfo & { last_message_text?: string }
          const preview = raw.last_message_text?.trim() || ''

          return (
            <TouchableOpacity
              key={chat.jid}
              style={[styles.chatRow, isActive && styles.chatRowActive]}
              onPress={() => handleSelectChat(chat)}
              activeOpacity={0.75}
            >
              <ChatAvatar chat={chat} deviceId={deviceId} size={42} />

              <View style={styles.chatInfo}>
                <View style={styles.chatTop}>
                  <Text maxFontSizeMultiplier={1.15} style={styles.chatName} numberOfLines={1}>
                    {title}
                  </Text>
                  <Text
                    maxFontSizeMultiplier={1.15}
                    style={[styles.chatTime, hasUnread && styles.chatTimeUnread]}
                    numberOfLines={1}
                  >
                    {formatWhatsAppListTime(chat.last_message_time)}
                  </Text>
                </View>

                <View style={styles.chatBottom}>
                  <Text maxFontSizeMultiplier={1.15} style={styles.chatPreview} numberOfLines={1}>
                    {preview || ' '}
                  </Text>
                  {hasUnread ? (
                    <View style={styles.unreadBadge}>
                      <Text maxFontSizeMultiplier={1.15} style={styles.unreadBadgeText}>
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </TouchableOpacity>
          )
        })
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
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  chatRowActive: {
    backgroundColor: '#202c33',
  },
  chatInfo: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  chatTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chatName: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '500',
    color: '#e9edef',
  },
  chatTime: {
    fontSize: 11.5,
    color: '#8696a0',
  },
  chatTimeUnread: {
    color: '#25d366',
    fontWeight: '600',
  },
  chatBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chatPreview: {
    flex: 1,
    fontSize: 12.5,
    color: '#8696a0',
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: '#25d366',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0b141a',
  },
  avatarCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    fontWeight: '700',
  },
})
