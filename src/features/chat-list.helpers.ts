import type { ChatInfo } from '../../api/chat'
import { senderDisplayName } from './display-name'
import { classifyWsEvent, extractEventFields, type WsEvent } from '../../lib/events'
import { isZeroTime } from '../../lib/format'

export const CHAT_PAGE_SIZE = 25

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

export function lookupLocalUnreadForJid(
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

export function lookupFreshIncomingForJid(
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

export function isDirectOrGroupChat(chat: ChatInfo): boolean {
  const jid = chat.jid.toLowerCase()
  return jid.endsWith('@s.whatsapp.net') || jid.endsWith('@g.us')
}

export function isChatArchived(chat: ChatInfo, archivedJids: Record<string, boolean>): boolean {
  if (archivedJids[chat.jid] === false) return false
  if (archivedJids[chat.jid] === true) return true
  return Boolean(chat.archived)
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

export function parseWsIncomingForList(event: WsEvent): {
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

export function formatMessageWithSender(msg: {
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

export function extractChatListPreview(chat: ChatInfo): {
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

export function sortChatsNewestFirst(chats: ChatInfo[], pinnedMap: Record<string, boolean>): ChatInfo[] {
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

export function formatWhatsAppListTime(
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
