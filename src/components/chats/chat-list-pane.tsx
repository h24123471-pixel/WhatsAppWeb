import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, Check, Pin, Search } from 'lucide-react'
import { getChatMessages, listChats, type ChatInfo } from '@/api/chat'
import { getUserAvatar } from '@/api/user'
import { Switch } from '@/components/ui/switch'
import { chatListQueryKey } from '@/features/chat/device-scope'
import { chatDisplayName, senderDisplayName } from '@/features/chat/display-name'
import { isMessageOrChatEvent, onWsEvent } from '@/lib/events'
import { isZeroTime } from '@/lib/format'
import { connectionPlaceholder, trackedQueryFn } from '@/lib/private-query'
import { cn } from '@/lib/utils'
import { useConnection } from '@/stores/connection'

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

export function avatarStyleFor(seed: string) {
  const item = AVATAR_PALETTE[hashSeed(seed) % AVATAR_PALETTE.length]
  return { backgroundColor: item.bg, color: item.color }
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
  }
  const count = raw.unread_count ?? raw.unreadCount
  return typeof count === 'number' && Number.isFinite(count) && count > 0
    ? Math.floor(count)
    : 0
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
    <div className="flex flex-col divide-y divide-white/[0.04]">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex animate-pulse items-center gap-3.5 px-4 py-3"
          aria-hidden="true"
        >
          <div className="h-10 w-10 shrink-0 rounded-full bg-[#2a2f32]" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3 w-3/4 rounded bg-[#2a2f32]" />
            <div className="h-2.5 w-1/2 rounded bg-[#202427]" />
          </div>
          <div className="h-2.5 w-8 shrink-0 rounded bg-[#2a2f32]" />
        </div>
      ))}
    </div>
  )
}

export function ChatAvatar({
  chat,
  deviceId,
  className,
  selected,
}: {
  chat: ChatInfo
  deviceId: string
  className?: string
  selected?: boolean
}) {
  const title = chatDisplayName(chat)
  const initial = title.slice(0, 1).toUpperCase() || '?'
  const connectionId = useConnection((state) => state.connectionId)

  const avatarQuery = useQuery({
    queryKey: ['chat-avatar', deviceId, chat.jid, connectionId],
    queryFn: trackedQueryFn(connectionId, () =>
      getUserAvatar({ phone: chat.jid }, deviceId),
    ),
    enabled: connectionId !== null && Boolean(chat.jid),
    retry: false,
    staleTime: 5 * 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getUserAvatar>>>(connectionId),
  })

  const avatarUrl = avatarQuery.data?.url

  return (
    <span className="relative inline-flex shrink-0">
      <span
        className={cn('wa-avatar shrink-0 overflow-hidden', className)}
        style={avatarStyleFor(chat.jid)}
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt={title} className="h-full w-full object-cover" />
        ) : (
          initial
        )}
      </span>
      {selected && (
        <span
          aria-label="Selected"
          className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#0b141a] bg-[#25d366] text-[#0b141a]"
        >
          <Check className="size-2.5 stroke-[3]" />
        </span>
      )}
    </span>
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
  const title = chatDisplayName(chat)
  const baseInfo = useMemo(() => extractChatListPreview(chat), [chat])
  const rawUnread = getChatUnreadCount(chat)
  const unreadCount = isActive || isMarkedRead ? 0 : rawUnread
  const hasUnread = unreadCount > 0

  const longPressTimerRef = useRef<number | null>(null)
  const longPressLockUntilRef = useRef<number>(0)
  const startPointRef = useRef<{ x: number; y: number } | null>(null)

  const latestMsgQuery = useQuery({
    queryKey: ['chat-last-sender-preview', deviceId, chat.jid, chat.last_message_time, connectionId],
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(chat.jid, { limit: 1 }, deviceId),
    ),
    enabled: connectionId !== null && baseInfo.needsMessageLookup,
    retry: false,
    staleTime: 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getChatMessages>>>(connectionId),
  })

  const latestMsg = latestMsgQuery.data?.data?.[0]
  const fallbackPreview = latestMsg
    ? isGroupJid(chat.jid)
      ? formatMessageWithSender(latestMsg)
      : formatPreviewKind(latestMsg.content, latestMsg.media_type)
    : ''
  const preview =
    (baseInfo.needsMessageLookup ? fallbackPreview : baseInfo.preview) || baseInfo.preview

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  useEffect(() => {
    return () => clearLongPress()
  }, [])

  const triggerLongPressSelect = () => {
    clearLongPress()
    longPressLockUntilRef.current = Date.now() + 750
    if (!isSelected) {
      onToggleSelect(chat.jid)
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    startPointRef.current = { x: e.clientX, y: e.clientY }
    clearLongPress()
    longPressTimerRef.current = window.setTimeout(() => {
      triggerLongPressSelect()
    }, 450)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!startPointRef.current || longPressTimerRef.current === null) return
    const dx = Math.abs(e.clientX - startPointRef.current.x)
    const dy = Math.abs(e.clientY - startPointRef.current.y)
    if (dx > 8 || dy > 8) {
      clearLongPress()
    }
  }

  const handlePointerEnd = () => {
    startPointRef.current = null
    clearLongPress()
  }

  const handleClick = () => {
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
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onContextMenu={(e) => {
        e.preventDefault()
        triggerLongPressSelect()
      }}
      onClick={handleClick}
      className={cn(
        'wa-chat-item select-none',
        isActive && !selectionMode && 'active',
        isSelected && 'bg-[#25d366]/10',
      )}
    >
      <ChatAvatar chat={chat} deviceId={deviceId} selected={isSelected} />
      <span className="wa-chat-info">
        <span className="wa-chat-top">
          <span className="wa-chat-name">{title}</span>
          <span className={cn('wa-chat-time', hasUnread && 'is-unread')}>
            {formatWhatsAppListTime(chat.last_message_time)}
          </span>
        </span>
        <span className="wa-chat-bottom">
          {preview ? (
            <span className="wa-chat-preview">{preview}</span>
          ) : (
            <span className="wa-chat-preview" />
          )}
          <span className="flex shrink-0 items-center gap-1.5">
            {isPinned && <Pin className="size-3.5 text-[#9aa0a6]" />}
            {hasUnread && (
              <span
                className="wa-unread-badge"
                aria-label={`${unreadCount} unread messages`}
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </span>
        </span>
      </span>
    </button>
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
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    placeholderData: connectionPlaceholder<ChatListQueryData>(connectionId),
  })

  const { refetch } = query

  useEffect(() => {
    return onWsEvent((event) => {
      if (isMessageOrChatEvent(String(event.code || ''))) {
        void refetch()
      }
    })
  }, [refetch])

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
    <div className="flex h-full min-h-0 flex-col gap-1.5">
      {(showSearch || search.length > 0 || hasMedia) && (
        <div className="wa-filter-box">
          <div className="wa-search-wrap">
            <Search className="wa-search-icon size-3.5" />
            <input
              type="text"
              className="wa-search-input"
              placeholder="Search chats & groups"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
              }}
            />
          </div>
          <label className="wa-switch-row">
            <Switch
              checked={hasMedia}
              onCheckedChange={(value) => {
                setHasMedia(value)
              }}
            />
            <span>Media only</span>
          </label>
        </div>
      )}

      <div className="wa-chat-list">
        {!viewingArchived && activeAndArchived.archived.length > 0 && (
          <button
            type="button"
            onClick={() => onOpenArchived?.()}
            className="wa-chat-item flex w-full items-center justify-between px-4 py-2.5 text-left"
          >
            <span className="flex items-center gap-3.5">
              <span className="flex h-10 w-10 items-center justify-center text-[#9aa0a6]">
                <Archive className="size-4" />
              </span>
              <span className="text-sm font-medium text-[#e9edef]">Archived</span>
            </span>
            <span className="text-xs font-medium text-[#25d366]">
              {activeAndArchived.archived.length}
            </span>
          </button>
        )}

        {query.isLoading ? (
          <ChatListSkeleton count={12} />
        ) : visibleChats.length === 0 ? (
          <p className="p-6 text-center text-xs text-[#9aa0a6]">
            {viewingArchived ? 'No archived chats' : 'No active chats yet'}
          </p>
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
      </div>
    </div>
  )
}
