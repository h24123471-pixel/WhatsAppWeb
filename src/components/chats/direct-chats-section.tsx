import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, MessageSquarePlus } from 'lucide-react'
import { listChats, type ChatInfo } from '@/api/chat'
import { getUserAvatar } from '@/api/user'
import { chatListQueryKey } from '@/features/chat/device-scope'
import { chatDisplayName } from '@/features/chat/display-name'
import { isZeroTime } from '@/lib/format'
import { connectionPlaceholder, trackedQueryFn } from '@/lib/private-query'
import { cn } from '@/lib/utils'
import { useConnection } from '@/stores/connection'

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
  className,
}: {
  chat: ChatInfo
  deviceId: string
  className?: string
}) {
  const title = chatDisplayName(chat)
  const initial = title.slice(0, 1).toUpperCase() || '?'
  const connectionId = useConnection((state) => state.connectionId)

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
    <span
      className={cn('wa-avatar overflow-hidden', className)}
      style={avatarStyleFor(chat.jid)}
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt={title} className="h-full w-full object-cover" />
      ) : (
        initial
      )}
    </span>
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
  onCountChange,
}: {
  deviceId: string
  selectedJid: string | null
  search: string
  hasMedia: boolean
  offset: number
  limit: number
  onSelect: (chat: ChatInfo) => void
  onCountChange?: (count: number, rawLength: number) => void
}) {
  const navigate = useNavigate()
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
    <div>
      <div className="flex items-center justify-between pr-2">
        <div className="wa-section-label">Chats</div>
        <button
          type="button"
          onClick={() => navigate('/contact')}
          className="inline-flex items-center gap-1 rounded-full bg-[#25d366]/15 px-2.5 py-1 text-xs font-medium text-[#25d366] transition hover:bg-[#25d366]/25"
        >
          <MessageSquarePlus className="size-3.5" />
          <span>Start chat</span>
        </button>
      </div>

      {query.isLoading ? (
        <div className="flex justify-center p-4">
          <Loader2 className="size-5 animate-spin text-[#25d366]" />
        </div>
      ) : directChats.length === 0 ? (
        <p className="px-3 py-2 text-xs text-[#9aa0a6]">No active chats yet</p>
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
            <button
              key={chat.jid}
              type="button"
              onClick={() => handleSelectChat(chat)}
              className={cn('wa-chat-item', isActive && 'active')}
            >
              <ChatAvatar chat={chat} deviceId={deviceId} />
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
            </button>
          )
        })
      )}
    </div>
  )
}
