import type { ChatInfo, MessageInfo } from '../../api/chat'
import { senderDisplayName } from '../chat/display-name'
import { chatDisplayName } from '../chat/display-name'
import { isZeroTime } from '../../lib/format'

export const STATUS_BROADCAST_JID = 'status@broadcast'
export const INITIAL_STATUS_VISIBLE = 3
export const STATUS_FETCH_LIMIT = 100
export const STATUS_POLL_MS = 15_000
export const STATUS_FULL_LIST_FILTERS = { search: '', hasMedia: false, offset: 0 }
export const STATUS_MESSAGE_FILTERS = { search: '', mediaOnly: false, offset: 0 }

const AVATAR_PALETTE = [
  { bg: '#81c784', color: '#0a3312' },
  { bg: '#ce93d8', color: '#2d0b36' },
  { bg: '#ffb74d', color: '#3d2200' },
  { bg: '#ff8a65', color: '#3b1005' },
  { bg: '#ffd54f', color: '#3b2c00' },
  { bg: '#e57373', color: '#3b0a0a' },
]

const STATUS_TEXT_BACKGROUNDS = [
  '#1f3a2d',
  '#2c1e38',
  '#3b2914',
  '#172c3d',
]

export type StatusEntry = {
  id: string
  senderJid: string
  senderName: string
  timestamp: string
  chat: ChatInfo
  messages: MessageInfo[]
}

function hashSeed(seed: string): number {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return hash
}

export function avatarColorsFor(seed: string) {
  return AVATAR_PALETTE[hashSeed(seed) % AVATAR_PALETTE.length]
}

export function statusTextBgFor(seed: string): string {
  return STATUS_TEXT_BACKGROUNDS[hashSeed(seed) % STATUS_TEXT_BACKGROUNDS.length]
}

export function isStatusBroadcast(jid: string): boolean {
  return jid.toLowerCase().includes(STATUS_BROADCAST_JID)
}

export function extractSenderJid(msg: MessageInfo): string {
  const raw = msg as MessageInfo & {
    sender_jid?: string
    sender?: string
    participant?: string
    from?: string
    jid?: string
  }
  const candidate =
    raw.sender_jid || raw.sender || raw.participant || raw.from || raw.jid || STATUS_BROADCAST_JID
  return candidate.includes('@') ? candidate : `${candidate}@s.whatsapp.net`
}

export function sortMessagesChronologically(messages: MessageInfo[]): MessageInfo[] {
  return [...messages].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  )
}

function formatClock24(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

export function formatStatusTime(
  timestamp: string | undefined,
  includeClock24 = false,
): string {
  if (!timestamp || isZeroTime(timestamp)) return ''
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) return ''

  const diffMs = Math.max(0, Date.now() - parsed.getTime())
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)

  let relativeLabel = 'Just now'
  if (diffSeconds < 60) {
    relativeLabel = 'Just now'
  } else if (diffMinutes < 60) {
    relativeLabel = `${diffMinutes} min`
  } else if (diffHours < 24) {
    relativeLabel = `${diffHours}h`
  } else {
    relativeLabel = `${diffDays}d`
  }

  if (!includeClock24) {
    return relativeLabel
  }

  return `${relativeLabel} · ${formatClock24(parsed)}`
}

export function buildStatusEntries(
  allChats: ChatInfo[],
  rawMessages: MessageInfo[],
): StatusEntry[] {
  const sortedDesc = [...rawMessages].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  )

  if (sortedDesc.length > 0) {
    const grouped = new Map<string, StatusEntry>()
    for (const msg of sortedDesc) {
      const senderJid = extractSenderJid(msg)
      const key = senderJid.toLowerCase()
      const senderName =
        senderDisplayName(msg) || senderJid.split('@')[0] || 'Status Update'

      const existing = grouped.get(key)
      if (!existing) {
        grouped.set(key, {
          id: `${key}:${msg.id}`,
          senderJid,
          senderName,
          timestamp: msg.timestamp,
          chat: {
            jid: senderJid,
            name: senderName,
            last_message_time: msg.timestamp,
          } as ChatInfo,
          messages: [msg],
        })
      } else {
        existing.messages.push(msg)
      }
    }
    return Array.from(grouped.values())
  }

  return allChats
    .filter((chat) => isStatusBroadcast(chat.jid))
    .map((chat) => ({
      id: chat.jid,
      senderJid: chat.jid,
      senderName: chatDisplayName(chat) || 'Status',
      timestamp: chat.last_message_time,
      chat,
      messages: [],
    }))
}
