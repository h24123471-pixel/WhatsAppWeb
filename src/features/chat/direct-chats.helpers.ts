import type { ChatInfo } from '../../api/chat'
import { isZeroTime } from '../../lib/format'

const AVATAR_PALETTE = [
  { bg: '#81c784', color: '#0a3312' },
  { bg: '#ce93d8', color: '#2d0b36' },
  { bg: '#ffb74d', color: '#3d2200' },
  { bg: '#ff8a65', color: '#3b1005' },
  { bg: '#ffd54f', color: '#3b2c00' },
  { bg: '#e57373', color: '#3b0a0a' },
]

export function avatarStyleFor(seed: string) {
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
