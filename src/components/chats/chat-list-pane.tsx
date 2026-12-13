import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, Check, Pin, Search } from 'lucide-react-native'
import {
  getChatMessages,
  listChats,
  normalizeChatUnreadCount,
  type ChatInfo,
} from '../../api/chat'
import { getUserAvatar } from '../../api/user'
import { chatListQueryKey } from '../../features/chat/device-scope'
import { chatDisplayName, senderDisplayName } from '../../features/chat/display-name'
import { useNetInfoOnline } from '../../hooks/use-net-info-online'
import {
  classifyWsEvent,
  extractEventFields,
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
  return normalizeChatUnreadCount(chat)
}

export function normalizeComparableJid(jid: string | null | undefined): string {
  if (!jid) return ''
  const trimmed = jid.trim().toLowerCase()
  const atIdx = trimmed.indexOf('@')
  if (atIdx === -1) return trimmed.split(':')[0] || trimmed
  const userPart = trimmed.slice(0, atIdx).split(':')[0] || ''
  const serverPart = trimmed.slice(atIdx + 1)
  return `${userPart}@${serverPart}`
}

export function isSameChatJid(a: string | null | undefined, b: string | null | undefined): boolean {
  const normA = normalizeComparableJid(a)
  const normB = normalizeComparableJid(b)
  return Boolean(normA && normB && normA === normB)
}

function lookupLocalUnreadForJid(
  localUnread: Record<string, number>,
  chatJid: string,
): number {
  if (typeof localUnread[chatJid] === 'number' && localUnread[chatJid] > 0) {
    return localUnread[chatJid]
  }
  const targetNorm = normalizeComparableJid(chatJid)
  if (!targetNorm) return 0
  let total = 0
  for (const [key, val] of Object.entries(localUnread)) {
    if (typeof val === 'number' && val > 0 && normalizeComparableJid(key) === targetNorm) {
      total += val
    }
  }
  return total
}

function lookupFreshIncomingForJid(
  freshMap: Record<string, number>,
  chatJid: string,
): number | undefined {
  if (typeof freshMap[chatJid] === 'number' && freshMap[chatJid] > 0) {
    return freshMap[chatJid]
  }
  const targetNorm = normalizeComparableJid(chatJid)
  if (!targetNorm) return undefined
  let latest = 0
  for (const [key, ts] of Object.entries(freshMap)) {
    if (typeof ts === 'number' && ts > latest && normalizeComparableJid(key) === targetNorm) {
      latest = ts
    }
  }
  return latest > 0 ? latest : undefined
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

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function pickString(records: Array<Record<string, unknown>>, keys: string[]): string {
  for (const rec of records) {
    for (const key of keys) {
      const val = rec[key]
      if (typeof val === 'string' && val.trim().length > 0) {
        return val.trim()
      }
    }
  }
  return ''
}

function pickBoolean(records: Array<Record<string, unknown>>, keys: string[]): boolean {
  for (const rec of records) {
    for (const key of keys) {
      const val = rec[key]
      if (typeof val === 'boolean') return val
      if (typeof val === 'number') return val === 1
      if (typeof val === 'string') {
        const lower = val.trim().toLowerCase()
        if (lower === 'true' || lower === '1' || lower === 'yes') return true
      }
    }
  }
  return false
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
  const root = asRecord(event.result)
  const nestedMsg = root ? asRecord(root.message) : null
  const nestedData = root ? asRecord(root.data) : null
  const nestedPayload = root ? asRecord(root.payload) : null
  const records = [nestedMsg, nestedData, nestedPayload, root].filter(
    (item): item is Record<string, unknown> => item !== null,
  )

  const chatJid =
    parsed.chatJid ||
    pickString(records, [
      'chat_jid',
      'chatJid',
      'remote_jid',
      'remoteJid',
      'conversation_jid',
      'jid',
      'from',
    ])

  if (!chatJid) return null

  const isFromMe = pickBoolean(records, ['is_from_me', 'isFromMe', 'from_me', 'fromMe'])
  const rawContent = pickString(records, ['content', 'text', 'body', 'caption', 'conversation'])
  const rawMedia = pickString(records, ['media_type', 'mediaType', 'type', 'message_type'])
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
  }
  const hasTime = Boolean(chat.last_message_time) && !isZeroTime(chat.last_message_time)
  const hasUnread = getChatUnreadCount(chat) > 0
  const hasLastMsg = Boolean(raw.last_message) || Boolean(chat.last_message_text?.trim())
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

function formatWhatsAppListTime(
  timestamp: string | undefined,
  freshIncomingAt: number | undefined,
  nowMs: number,
): string {
  if (typeof freshIncomingAt === 'number' && freshIncomingAt > 0) {
    const elapsedSec = Math.max(0, Math.floor((nowMs - freshIncomingAt) / 1000))
    if (elapsedSec < 60) {
      return 'now'
    }
    const elapsedMin = Math.floor(elapsedSec / 60)
    if (elapsedMin < 60) {
      return `${elapsedMin} min`
    }
  }

  if (!timestamp || isZeroTime(timestamp)) return ''
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''

  const diffSec = Math.floor((nowMs - date.getTime()) / 1000)
  if (diffSec >= 0 && diffSec < 60) {
    return 'now'
  }
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin >= 1 && diffMin < 60) {
    return `${diffMin} min`
  }

  const now = new Date(nowMs)
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfMsgDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const diffDays = Math.round((startOfToday - startOfMsgDay) / 86_400_000)

  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7 && diffDays > 1) {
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
  localUnreadCount,
  freshIncomingAt,
  nowMs,
  isSelected,
  isPinned,
  selectionMode,
  dpScale,
  onSelect,
  onToggleSelect,
}: {
  chat: ChatInfo
  deviceId: string
  isActive: boolean
  isMarkedRead: boolean
  localUnreadCount: number
  freshIncomingAt?: number
  nowMs: number
  isSelected: boolean
  isPinned: boolean
  selectionMode: boolean
  dpScale: number
  onSelect: (chat: ChatInfo) => void
  onToggleSelect: (jid: string) => void
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const title = chatDisplayName(chat)
  const baseInfo = useMemo(() => extractChatListPreview(chat), [chat])
  const unreadCount = isActive || isMarkedRead ? 0 : Math.max(0, localUnreadCount)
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

  const avatarSize = Math.round(38 * dpScale)
  const rowPadH = Math.round(10 * dpScale)
  const rowPadV = Math.round(9 * dpScale)
  const rowGap = Math.round(10 * dpScale)
  const nameSize = Math.round(14 * dpScale)
  const timeSize = Math.round(11 * dpScale)
  const previewSize = Math.round(12.5 * dpScale)

  return (
    <TouchableOpacity
      style={[
        styles.chatRow,
        {
          paddingHorizontal: rowPadH,
          paddingVertical: rowPadV,
          gap: rowGap,
        },
        isActive && !selectionMode && styles.chatRowActive,
        isSelected && styles.chatRowSelected,
      ]}
      onPress={handlePress}
      onLongPress={handleLongPress}
      delayLongPress={450}
      activeOpacity={0.75}
    >
      <ChatAvatar chat={chat} deviceId={deviceId} size={avatarSize} selected={isSelected} />

      <View style={styles.chatInfo}>
        <View style={styles.chatTop}>
          <Text
            maxFontSizeMultiplier={1.15}
            style={[
              styles.chatName,
              { fontSize: nameSize },
              hasUnread && styles.chatNameUnread,
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
          <Text
            maxFontSizeMultiplier={1.15}
            style={[
              styles.chatTime,
              { fontSize: timeSize },
              hasUnread && styles.chatTimeUnread,
            ]}
            numberOfLines={1}
          >
            {formatWhatsAppListTime(chat.last_message_time, freshIncomingAt, nowMs)}
          </Text>
        </View>

        <View style={styles.chatBottom}>
          <Text
            maxFontSizeMultiplier={1.15}
            style={[
              styles.chatPreview,
              { fontSize: previewSize },
              hasUnread && styles.chatPreviewUnread,
            ]}
            numberOfLines={1}
          >
            {preview || ' '}
          </Text>
          <View style={styles.chatBadges}>
            {isPinned ? <Pin size={13} color="#8696a0" strokeWidth={2} /> : null}
            {hasUnread ? (
              <View style={styles.unreadBadge}>
                <Text maxFontSizeMultiplier={1.15} style={styles.unreadBadgeText}>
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
  const { width } = useWindowDimensions()
  const dpScale = useMemo(() => {
    const safeWidth = width > 0 ? width : 360
    return Math.min(Math.max(safeWidth / 360, 0.88), 1.15)
  }, [width])

  const queryClient = useQueryClient()
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const selectedJidRef = useRef<string | null>(selectedJid)
  selectedJidRef.current = selectedJid

  const [search, setSearch] = useState('')
  const [hasMedia, setHasMedia] = useState(false)
  const [offset] = useState(0)
  const [readJids, setReadJids] = useState<Record<string, boolean>>({})
  const [freshIncomingMap, setFreshIncomingMap] = useState<Record<string, number>>({})
  const [nowMs, setNowMs] = useState<number>(() => Date.now())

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
    staleTime: 10_000,
    gcTime: 24 * 60 * 60_000,
  })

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
      }

      void queryClient.invalidateQueries({
        queryKey: ['chat-list', deviceId],
      })
    })
  }, [deviceId, queryClient, queryKey])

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
            <Text maxFontSizeMultiplier={1.15} style={styles.switchLabel}>
              Media only
            </Text>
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
              <Text maxFontSizeMultiplier={1.15} style={styles.archivedLabel}>
                Archived
              </Text>
            </View>
            <Text maxFontSizeMultiplier={1.15} style={styles.archivedCount}>
              {activeAndArchived.archived.length}
            </Text>
          </TouchableOpacity>
        ) : null}

        {query.isLoading && !query.data ? (
          <ChatListSkeleton count={12} />
        ) : visibleChats.length === 0 ? (
          <Text maxFontSizeMultiplier={1.15} style={styles.emptyText}>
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
              dpScale={dpScale}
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(233, 237, 239, 0.05)',
  },
  archivedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
    gap: 6,
  },
  chatName: {
    flex: 1,
    minWidth: 0,
    fontWeight: '500',
    color: '#e9edef',
  },
  chatNameUnread: {
    fontWeight: '700',
    color: '#ffffff',
  },
  chatTime: {
    flexShrink: 0,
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
    gap: 6,
  },
  chatPreview: {
    flex: 1,
    minWidth: 0,
    color: '#8696a0',
  },
  chatPreviewUnread: {
    color: '#e9edef',
    fontWeight: '500',
  },
  chatBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 5,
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
    flexShrink: 0,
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
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(233, 237, 239, 0.04)',
  },
  skeletonAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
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
