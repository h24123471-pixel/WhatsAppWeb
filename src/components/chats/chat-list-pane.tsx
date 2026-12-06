import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, Check, Pin, Search } from 'lucide-react-native'
import { getChatMessages, listChats, type ChatInfo } from '../../api/chat'
import { getUserAvatar } from '../../api/user'
import { chatListQueryKey } from '../../features/chat/device-scope'
import { chatDisplayName, senderDisplayName } from '../../features/chat/display-name'
import { useNetInfoOnline } from '../../hooks/use-net-info-online'
import {
  classifyWsEvent,
  extractEventFields,
  isMessageOrChatEvent,
  onWsEvent,
  type WsEvent,
} from '../../lib/events'
import { isZeroTime } from '../../lib/format'
import { trackedQueryFn } from '../../lib/private-query'
import { useConnection } from '../../stores/connection'

export const CHAT_PAGE_SIZE = 25

type ChatListQueryData = Awaited<ReturnType<typeof listChats>>

export const AVATAR_PALETTE = [
  { bg: '#81c784', color: '#0a3312' },
  { bg: '#ce93d8', color: '#2d0b36' },
  { bg: '#ffb74d', color: '#3d2200' },
  { bg: '#ff8a65', color: '#3b1005' },
  { bg: '#ffd54f', color: '#3b2c00' },
  { bg: '#e57373', color: '#3b0a0a' },
  { bg: '#4fc3f7', color: '#062c3d' },
  { bg: '#a1887f', color: '#2b1b17' },
]

export function hashSeed(seed: string): number {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return hash
}

export function avatarStyleFor(seed: string): { bg: string; color: string } {
  const item = AVATAR_PALETTE[hashSeed(seed) % AVATAR_PALETTE.length]
  return { bg: item.bg, color: item.color }
}

export function cleanJidOrPhone(raw: string): string {
  const base = raw.split('@')[0]?.split(':')[0]?.trim() || ''
  if (!base) return ''
  return /^\d{7,15}$/.test(base) ? `+${base}` : base
}

export function formatPreviewKind(content?: string, mediaType?: string): string {
  const cleanContent = content?.trim() || ''
  if (cleanContent) return cleanContent

  const kind = (mediaType || '').trim().toLowerCase()
  if (!kind) return ''
  if (kind.includes('sticker')) return 'Sticker'
  if (kind.includes('video')) return 'Video'
  if (kind.includes('audio') || kind.includes('ptt') || kind.includes('voice')) return 'Audio'
  if (kind.includes('image') || kind.includes('photo')) return 'Photo'
  if (kind.includes('document') || kind.includes('doc') || kind.includes('pdf')) return 'Document'
  return kind.charAt(0).toUpperCase() + kind.slice(1)
}

export function isGroupJid(jid: string): boolean {
  return jid.toLowerCase().endsWith('@g.us')
}

export function getChatUnreadCount(chat: ChatInfo): number {
  const raw = chat as ChatInfo & {
    unread_count?: number
    unreadCount?: number
    unread?: number | boolean
  }
  if (typeof raw.unread_count === 'number' && Number.isFinite(raw.unread_count) && raw.unread_count > 0) {
    return Math.floor(raw.unread_count)
  }
  if (typeof raw.unreadCount === 'number' && Number.isFinite(raw.unreadCount) && raw.unreadCount > 0) {
    return Math.floor(raw.unreadCount)
  }
  if (typeof raw.unread === 'number' && Number.isFinite(raw.unread) && raw.unread > 0) {
    return Math.floor(raw.unread)
  }
  if (raw.unread === true) {
    return 1
  }
  return 0
}

export function getTotalUnreadChatsCount(
  chats: ChatInfo[],
  archivedJids: Record<string, boolean> = {},
  readJids: Record<string, boolean> = {},
): number {
  return chats.reduce((sum, chat) => {
    if (!isDirectOrGroupChat(chat) || !hasChattedActivity(chat)) return sum
    if (isChatArchived(chat, archivedJids)) return sum
    if (readJids[chat.jid]) return sum
    return sum + (getChatUnreadCount(chat) > 0 ? 1 : 0)
  }, 0)
}

function normalizeComparableJid(jid: string | null | undefined): string {
  if (!jid) return ''
  const trimmed = jid.trim().toLowerCase()
  const atIdx = trimmed.indexOf('@')
  if (atIdx === -1) return trimmed.split(':')[0] || trimmed
  const userPart = trimmed.slice(0, atIdx).split(':')[0] || ''
  const serverPart = trimmed.slice(atIdx + 1)
  return `${userPart}@${serverPart}`
}

function matchesChatJid(entryJid: string, incomingJid: string | null): boolean {
  const a = normalizeComparableJid(entryJid)
  const b = normalizeComparableJid(incomingJid)
  return Boolean(a && b && a === b)
}

function parseWsIncomingForList(event: WsEvent): {
  chatJid: string
  isFromMe: boolean
  previewText: string
  timestampIso: string
} | null {
  const category = classifyWsEvent(String(event.code || ''))
  if (category !== 'message' && category !== 'chat') return null

  const parsed = extractEventFields(event.result)
  const root =
    event.result && typeof event.result === 'object' && !Array.isArray(event.result)
      ? (event.result as Record<string, unknown>)
      : null
  const nestedMsg =
    root?.message && typeof root.message === 'object' && !Array.isArray(root.message)
      ? (root.message as Record<string, unknown>)
      : null
  const nestedData =
    root?.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : null

  const chatJid =
    parsed.chatJid ||
    String(
      nestedMsg?.chat_jid ??
        nestedMsg?.remote_jid ??
        nestedMsg?.from ??
        nestedData?.chat_jid ??
        nestedData?.jid ??
        root?.chat_jid ??
        root?.jid ??
        '',
    ).trim()

  if (!chatJid) return null

  const rawFromMe =
    nestedMsg?.is_from_me ??
    nestedMsg?.from_me ??
    nestedData?.is_from_me ??
    nestedData?.from_me ??
    root?.is_from_me ??
    root?.from_me

  const isFromMe =
    rawFromMe === true ||
    rawFromMe === 1 ||
    String(rawFromMe ?? '').toLowerCase() === 'true'

  const rawContent = String(
    nestedMsg?.content ??
      nestedMsg?.text ??
      nestedMsg?.body ??
      nestedData?.content ??
      root?.content ??
      '',
  ).trim()
  const rawMedia = String(
    nestedMsg?.media_type ?? nestedData?.media_type ?? root?.media_type ?? '',
  ).trim()

  const previewText = formatPreviewKind(rawContent, rawMedia)
  const tsNum = parsed.timestamp
  const timestampIso =
    tsNum && Number.isFinite(tsNum)
      ? new Date(tsNum < 1_000_000_000_000 ? tsNum * 1000 : tsNum).toISOString()
      : new Date().toISOString()

  return {
    chatJid,
    isFromMe,
    previewText,
    timestampIso,
  }
}

function formatMessageWithSender(msg: {
  content?: string
  media_type?: string
  sender_display_name?: string
  sender_jid?: string
  is_from_me?: boolean
}): string {
  const body = formatPreviewKind(msg.content, msg.media_type)
  if (!body) return ''

  if (msg.is_from_me) {
    return `You: ${body}`
  }

  const senderName =
    senderDisplayName({
      sender_jid: msg.sender_jid || '',
      sender_display_name: msg.sender_display_name,
    }).trim() || (msg.sender_jid ? cleanJidOrPhone(msg.sender_jid) : '')

  const cleanSender = senderName.includes('@') ? cleanJidOrPhone(senderName) : senderName
  return cleanSender ? `${cleanSender}: ${body}` : body
}

function extractChatListPreview(chat: ChatInfo): {
  preview: string
  needsMessageLookup: boolean
} {
  const isGroup = isGroupJid(chat.jid)
  const raw = chat as ChatInfo & {
    last_message_text?: string
    last_message?: {
      content?: string
      text?: string
      media_type?: string
      sender_display_name?: string
      sender_jid?: string
      is_from_me?: boolean
    } | null
    last_message_sender?: string
    last_message_sender_name?: string
    last_message_sender_jid?: string
    last_message_is_from_me?: boolean
  }

  const body = formatPreviewKind(
    raw.last_message_text || raw.last_message?.content || raw.last_message?.text,
    raw.last_message?.media_type,
  )

  if (!isGroup) {
    return { preview: body, needsMessageLookup: !body }
  }

  const isFromMe = Boolean(raw.last_message_is_from_me ?? raw.last_message?.is_from_me)
  if (isFromMe && body) {
    return { preview: `You: ${body}`, needsMessageLookup: false }
  }

  const senderName =
    raw.last_message_sender_name?.trim() ||
    raw.last_message_sender?.trim() ||
    raw.last_message?.sender_display_name?.trim() ||
    (raw.last_message_sender_jid ? cleanJidOrPhone(raw.last_message_sender_jid) : '') ||
    (raw.last_message?.sender_jid ? cleanJidOrPhone(raw.last_message.sender_jid) : '')

  if (senderName && body) {
    return { preview: `${senderName}: ${body}`, needsMessageLookup: false }
  }

  return { preview: body, needsMessageLookup: true }
}

function isDirectOrGroupChat(chat: ChatInfo): boolean {
  const jid = chat.jid.toLowerCase()
  return jid.endsWith('@s.whatsapp.net') || jid.endsWith('@g.us')
}

function hasChattedActivity(chat: ChatInfo): boolean {
  const raw = chat as ChatInfo & {
    last_message?: unknown
    last_message_text?: string
  }
  const hasTime = Boolean(chat.last_message_time) && !isZeroTime(chat.last_message_time)
  const hasUnread = getChatUnreadCount(chat) > 0
  const hasLastMsg = Boolean(raw.last_message) || Boolean(raw.last_message_text?.trim())
  return hasTime || hasUnread || hasLastMsg
}

export function isChatArchived(chat: ChatInfo, archivedJids: Record<string, boolean>): boolean {
  if (archivedJids[chat.jid] === false) return false
  if (archivedJids[chat.jid] === true) return true
  return Boolean(chat.archived)
}

function sortChatsNewestFirst(chats: ChatInfo[], pinnedMap: Record<string, boolean>): ChatInfo[] {
  return [...chats].sort((a, b) => {
    const pinA = pinnedMap[a.jid] ? 1 : 0
    const pinB = pinnedMap[b.jid] ? 1 : 0
    if (pinA !== pinB) return pinB - pinA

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

function formatWhatsAppListTime(timestamp: string | undefined): string {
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

function ChatListSkeleton({ count = 12 }: { count?: number }) {
  return (
    <View style={styles.skeletonList}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.skeletonRow}>
          <View style={styles.skeletonAvatar} />
          <View style={styles.skeletonLines}>
            <View style={styles.skeletonLinePrimary} />
            <View style={styles.skeletonLineSecondary} />
          </View>
          <View style={styles.skeletonTime} />
        </View>
      ))}
    </View>
  )
}

export function ChatAvatar({
  chat,
  deviceId,
  size = 40,
  style,
  selected,
}: {
  chat: ChatInfo
  deviceId: string
  size?: number
  style?: StyleProp<ViewStyle>
  selected?: boolean
}) {
  const title = chatDisplayName(chat)
  const initial = title.slice(0, 1).toUpperCase() || '?'
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const palette = avatarStyleFor(chat.jid)

  const avatarQuery = useQuery({
    queryKey: ['chat-avatar', deviceId, chat.jid, connectionId],
    queryFn: trackedQueryFn(connectionId, () =>
      getUserAvatar({ phone: chat.jid }, deviceId),
    ),
    enabled: connectionId !== null && Boolean(chat.jid) && networkOnline,
    networkMode: 'offlineFirst',
    retry: false,
    staleTime: 5 * 60_000,
    gcTime: 24 * 60 * 60_000,
  })

  const avatarUrl = avatarQuery.data?.url

  return (
    <View style={[styles.avatarWrap, { width: size, height: size }, style]}>
      <View
        style={[
          styles.avatarCircle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: palette.bg,
          },
        ]}
      >
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatarImage} resizeMode="cover" />
        ) : (
          <Text
            style={[
              styles.avatarInitial,
              { color: palette.color, fontSize: Math.max(12, size * 0.4) },
            ]}
          >
            {initial}
          </Text>
        )}
      </View>
      {selected ? (
        <View style={styles.selectedBadge}>
          <Check size={10} color="#0b141a" strokeWidth={2.8} />
        </View>
      ) : null}
    </View>
  )
}

function ChatListRow({
  chat,
  deviceId,
  isActive,
  isMarkedRead,
  isSelected,
  isPinned,
  selectionMode,
  onSelect,
  onToggleSelect,
}: {
  chat: ChatInfo
  deviceId: string
  isActive: boolean
  isMarkedRead: boolean
  isSelected: boolean
  isPinned: boolean
  selectionMode: boolean
  onSelect: (chat: ChatInfo) => void
  onToggleSelect: (jid: string) => void
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const title = chatDisplayName(chat)
  const baseInfo = useMemo(() => extractChatListPreview(chat), [chat])
  const rawUnread = getChatUnreadCount(chat)
  const unreadCount = isActive || isMarkedRead ? 0 : rawUnread
  const hasUnread = unreadCount > 0
  const longPressLockUntilRef = useRef<number>(0)

  const latestMsgQuery = useQuery({
    queryKey: ['chat-last-sender-preview', deviceId, chat.jid, chat.last_message_time, connectionId],
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(chat.jid, { limit: 1 }, deviceId),
    ),
    enabled: connectionId !== null && baseInfo.needsMessageLookup && networkOnline,
    networkMode: 'offlineFirst',
    retry: false,
    staleTime: 60_000,
    gcTime: 24 * 60 * 60_000,
  })

  const latestMsg = latestMsgQuery.data?.data?.[0]
  const fallbackPreview = latestMsg
    ? isGroupJid(chat.jid)
      ? formatMessageWithSender(latestMsg)
      : formatPreviewKind(latestMsg.content, latestMsg.media_type)
    : ''
  const preview =
    (baseInfo.needsMessageLookup ? fallbackPreview : baseInfo.preview) || baseInfo.preview

  const handleLongPress = () => {
    longPressLockUntilRef.current = Date.now() + 750
    if (!isSelected) {
      onToggleSelect(chat.jid)
    }
  }

  const handlePress = () => {
    if (Date.now() < longPressLockUntilRef.current) {
      return
    }
    if (selectionMode) {
      onToggleSelect(chat.jid)
      return
    }
    onSelect(chat)
  }

  return (
    <TouchableOpacity
      style={[
        styles.chatRow,
        isActive && !selectionMode && styles.chatRowActive,
        isSelected && styles.chatRowSelected,
      ]}
      onPress={handlePress}
      onLongPress={handleLongPress}
      delayLongPress={450}
      activeOpacity={0.75}
    >
      <ChatAvatar chat={chat} deviceId={deviceId} size={42} selected={isSelected} />

      <View style={styles.chatInfo}>
        <View style={styles.chatTop}>
          <Text style={[styles.chatName, hasUnread && styles.chatNameUnread]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.chatTime, hasUnread && styles.chatTimeUnread]} numberOfLines={1}>
            {formatWhatsAppListTime(chat.last_message_time)}
          </Text>
        </View>

        <View style={styles.chatBottom}>
          <Text style={[styles.chatPreview, hasUnread && styles.chatPreviewUnread]} numberOfLines={1}>
            {preview || ' '}
          </Text>
          <View style={styles.chatBadges}>
            {isPinned ? <Pin size={13} color="#8696a0" strokeWidth={2} /> : null}
            {hasUnread ? (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadBadgeText}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </TouchableOpacity>
  )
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
  viewingArchived?: boolean
  onOpenArchived?: () => void
  onArchivedCountChange?: (count: number) => void
}) {
  const queryClient = useQueryClient()
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const [search, setSearch] = useState('')
  const [hasMedia, setHasMedia] = useState(false)
  const [offset] = useState(0)
  const [readJids, setReadJids] = useState<Record<string, boolean>>({})

  const selectedSet = useMemo(() => new Set(selectedJids), [selectedJids])
  const selectionMode = selectedSet.size > 0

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
    refetchOnWindowFocus: networkOnline,
    refetchOnReconnect: true,
    staleTime: 5 * 60_000,
    gcTime: 24 * 60 * 60_000,
  })

  const { refetch } = query

  useEffect(() => {
    return onWsEvent((event) => {
      const incoming = parseWsIncomingForList(event)
      if (incoming) {
        const isCurrentlyOpen =
          Boolean(selectedJid) && matchesChatJid(incoming.chatJid, selectedJid)

        if (!incoming.isFromMe && !isCurrentlyOpen) {
          setReadJids((prev) => {
            if (!prev[incoming.chatJid]) return prev
            const next = { ...prev }
            delete next[incoming.chatJid]
            return next
          })

          queryClient.setQueryData<ChatListQueryData | undefined>(queryKey, (old) => {
            if (!old?.data) return old
            return {
              ...old,
              data: old.data.map((item) => {
                if (!matchesChatJid(item.jid, incoming.chatJid)) return item
                const currentUnread = getChatUnreadCount(item)
                const nextUnread = currentUnread + 1
                return {
                  ...item,
                  unread_count: nextUnread,
                  unreadCount: nextUnread,
                  unread: nextUnread,
                  last_message_time: incoming.timestampIso || item.last_message_time,
                  ...(incoming.previewText ? { last_message_text: incoming.previewText } : {}),
                } as ChatInfo
              }),
            }
          })
        } else {
          queryClient.setQueryData<ChatListQueryData | undefined>(queryKey, (old) => {
            if (!old?.data) return old
            return {
              ...old,
              data: old.data.map((item) => {
                if (!matchesChatJid(item.jid, incoming.chatJid)) return item
                return {
                  ...item,
                  last_message_time: incoming.timestampIso || item.last_message_time,
                  ...(incoming.previewText ? { last_message_text: incoming.previewText } : {}),
                } as ChatInfo
              }),
            }
          })
        }
      }

      if (networkOnline && isMessageOrChatEvent(String(event.code || ''))) {
        void refetch()
      }
    })
  }, [networkOnline, queryClient, queryKey, refetch, selectedJid])

  useEffect(() => {
    if (!selectedJid) return
    setReadJids((prev) => (prev[selectedJid] ? prev : { ...prev, [selectedJid]: true }))
    queryClient.setQueryData<ChatListQueryData | undefined>(queryKey, (old) => {
      if (!old?.data) return old
      return {
        ...old,
        data: old.data.map((item) =>
          matchesChatJid(item.jid, selectedJid)
            ? ({ ...item, unread_count: 0, unreadCount: 0, unread: 0 } as ChatInfo)
            : item,
        ),
      }
    })
  }, [queryClient, queryKey, selectedJid])

  const handleSelectChat = (chat: ChatInfo) => {
    setReadJids((prev) => ({ ...prev, [chat.jid]: true }))

    queryClient.setQueryData<ChatListQueryData | undefined>(queryKey, (old) => {
      if (!old?.data) return old
      return {
        ...old,
        data: old.data.map((item: ChatInfo) =>
          item.jid === chat.jid
            ? ({ ...item, unread_count: 0, unreadCount: 0, unread: 0 } as ChatInfo)
            : item,
        ),
      }
    })

    onSelect({ ...chat, unread_count: 0, unreadCount: 0, unread: 0 } as ChatInfo)
  }

  const activeAndArchived = useMemo(() => {
    const base = (query.data?.data ?? []).filter(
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
  }, [query.data?.data, archivedJids, pinnedMap])

  useEffect(() => {
    onArchivedCountChange?.(activeAndArchived.archived.length)
  }, [activeAndArchived.archived.length, onArchivedCountChange])

  const visibleChats = viewingArchived ? activeAndArchived.archived : activeAndArchived.active

  return (
    <View style={styles.root}>
      {showSearch || search.length > 0 || hasMedia ? (
        <View style={styles.filterBox}>
          <View style={styles.searchWrap}>
            <Search size={15} color="#8696a0" strokeWidth={2} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search chats & groups"
              placeholderTextColor="#8696a0"
              value={search}
              onChangeText={setSearch}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          <View style={styles.switchRow}>
            <Switch
              value={hasMedia}
              onValueChange={setHasMedia}
              trackColor={{ false: '#2a3942', true: 'rgba(37, 211, 102, 0.45)' }}
              thumbColor={hasMedia ? '#25d366' : '#8696a0'}
            />
            <Text style={styles.switchLabel}>Media only</Text>
          </View>
        </View>
      ) : null}

      <ScrollView style={styles.listScroll} keyboardShouldPersistTaps="handled">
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

        {query.isLoading && !query.data ? (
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
              isActive={selectedJid === chat.jid}
              isMarkedRead={Boolean(readJids[chat.jid])}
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
  filterBox: {
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#202c33',
    borderRadius: 8,
    paddingHorizontal: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    height: 38,
    fontSize: 14,
    color: '#e9edef',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  switchLabel: {
    fontSize: 13,
    color: '#e9edef',
  },
  listScroll: {
    flex: 1,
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
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(233, 237, 239, 0.04)',
  },
  chatRowActive: {
    backgroundColor: '#202c33',
  },
  chatRowSelected: {
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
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
    fontSize: 15,
    fontWeight: '500',
    color: '#e9edef',
  },
  chatNameUnread: {
    fontWeight: '700',
    color: '#ffffff',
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
    fontSize: 13,
    color: '#8696a0',
  },
  chatPreviewUnread: {
    color: '#e9edef',
    fontWeight: '500',
  },
  chatBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  avatarWrap: {
    position: 'relative',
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
  selectedBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#25d366',
    borderWidth: 1.5,
    borderColor: '#0b141a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  skeletonList: {
    flexDirection: 'column',
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(233, 237, 239, 0.04)',
  },
  skeletonAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#202c33',
  },
  skeletonLines: {
    flex: 1,
    gap: 7,
  },
  skeletonLinePrimary: {
    height: 12,
    width: '70%',
    borderRadius: 6,
    backgroundColor: '#202c33',
  },
  skeletonLineSecondary: {
    height: 10,
    width: '45%',
    borderRadius: 5,
    backgroundColor: '#111b21',
  },
  skeletonTime: {
    width: 34,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#202c33',
  },
})
