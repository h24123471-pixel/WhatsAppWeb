import type { ChatInfo, MessageInfo } from '../../api/chat'
import { cleanJidOrPhone, hashSeed, isGroupJid, isSameChatJid } from '../../components/chats/chat-list-pane'
import { classifyWsEvent, extractEventFields, type WsEvent } from '../../lib/events'
import { isZeroTime } from '../../lib/format'
import { senderDisplayName } from './display-name'

export type ChatMessagesQueryData = {
  data?: MessageInfo[]
  chat_info?: ChatInfo
}

export const AVATAR_PALETTE = [
  { bg: '#81c784', color: '#0a3312' },
  { bg: '#ce93d8', color: '#2d0b36' },
  { bg: '#ffb74d', color: '#3d2200' },
  { bg: '#ff8a65', color: '#3b1005' },
  { bg: '#ffd54f', color: '#3b2c00' },
  { bg: '#e57373', color: '#3b0a0a' },
]

export const SENDER_NAME_COLORS = [
  '#53bdeb',
  '#ff8a65',
  '#ba68c8',
  '#81c784',
  '#ffd54f',
  '#4dd0e1',
  '#f06292',
  '#aed581',
]

export function senderAvatarPaletteFor(seed: string) {
  return AVATAR_PALETTE[hashSeed(seed) % AVATAR_PALETTE.length]
}

export function senderColorFor(seed: string): string {
  return SENDER_NAME_COLORS[hashSeed(seed) % SENDER_NAME_COLORS.length]
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

export function pickFirstString(records: Array<Record<string, unknown>>, keys: string[]): string {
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

export function pickFirstBoolean(records: Array<Record<string, unknown>>, keys: string[]): boolean {
  for (const rec of records) {
    for (const key of keys) {
      const val = rec[key]
      if (typeof val === 'boolean') return val
      if (typeof val === 'number') return val === 1
      if (typeof val === 'string') {
        const lower = val.trim().toLowerCase()
        if (lower === 'true' || lower === '1' || lower === 'yes') return true
        if (lower === 'false' || lower === '0' || lower === 'no') return false
      }
    }
  }
  return false
}

export function isGroupAdminFromChat(chat?: ChatInfo | null): boolean {
  const rec = asRecord(chat)
  if (!rec) return false

  if (pickFirstBoolean([rec], ['is_admin', 'isAdmin', 'admin', 'is_super_admin', 'isSuperAdmin'])) {
    return true
  }

  const role = pickFirstString([rec], ['role', 'member_role', 'participant_role']).toLowerCase()
  if (role === 'admin' || role === 'superadmin' || role === 'super_admin' || role === 'owner') {
    return true
  }

  const participants = Array.isArray(rec.participants) ? rec.participants : []
  for (const p of participants) {
    const pRec = asRecord(p)
    if (!pRec) continue
    const isSelf = pickFirstBoolean([pRec], ['is_me', 'isMe', 'self', 'is_self'])
    if (!isSelf) continue
    if (pickFirstBoolean([pRec], ['is_admin', 'isAdmin', 'admin', 'is_super_admin', 'isSuperAdmin'])) {
      return true
    }
    const pRole = pickFirstString([pRec], ['role']).toLowerCase()
    if (pRole === 'admin' || pRole === 'superadmin' || pRole === 'super_admin') {
      return true
    }
  }

  return false
}

export function normalizeWsTimestamp(rawTs: number | null): string {
  if (!rawTs || !Number.isFinite(rawTs)) return new Date().toISOString()
  const ms = rawTs < 1_000_000_000_000 ? rawTs * 1000 : rawTs
  const date = new Date(ms)
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString()
}

export function extractIncomingMessageFromEvent(
  event: WsEvent,
  activeChatJid: string,
): MessageInfo | null {
  const category = classifyWsEvent(String(event.code || ''))
  if (category !== 'message' && category !== 'chat' && category !== 'edit') {
    return null
  }

  const parsed = extractEventFields(event.result)
  const root = asRecord(event.result)
  const nestedData = root ? asRecord(root.data) : null
  const nestedPayload = root ? asRecord(root.payload) : null
  const nestedMsg = root ? asRecord(root.message) : null
  const nestedExt = nestedMsg ? asRecord(nestedMsg.extendedTextMessage) : null
  const records = [nestedExt, nestedMsg, nestedData, nestedPayload, root].filter(
    (item): item is Record<string, unknown> => item !== null,
  )

  const isFromMe = pickFirstBoolean(records, [
    'is_from_me',
    'isFromMe',
    'from_me',
    'fromMe',
  ])

  const candidateChatJid =
    parsed.chatJid ||
    pickFirstString(records, [
      'chat_jid',
      'chatJid',
      'remote_jid',
      'remoteJid',
      'conversation_jid',
      'jid',
      'from',
      'to',
    ])

  const senderJid =
    parsed.senderJid ||
    pickFirstString(records, ['sender_jid', 'senderJid', 'participant', 'sender', 'from'])

  const matchesChat =
    isSameChatJid(candidateChatJid, activeChatJid) ||
    (!isGroupJid(activeChatJid) && isSameChatJid(senderJid, activeChatJid))

  if (!matchesChat) return null

  const content = pickFirstString(records, [
    'content',
    'text',
    'body',
    'caption',
    'conversation',
    'extended_text',
  ])
  const mediaType = pickFirstString(records, [
    'media_type',
    'mediaType',
    'type',
    'message_type',
    'messageType',
  ])

  const hasMeaningfulMedia =
    Boolean(mediaType) &&
    !['text', 'chat', 'conversation', 'extendedtextmessage', 'reaction', 'protocol'].includes(
      mediaType.toLowerCase(),
    )

  if (!content && !hasMeaningfulMedia) {
    return null
  }

  const msgId =
    parsed.messageId ||
    pickFirstString(records, ['id', 'message_id', 'messageId', 'stanza_id', 'stanzaId'])

  const senderDisplay =
    parsed.displayName ||
    pickFirstString(records, [
      'sender_display_name',
      'senderDisplayName',
      'push_name',
      'pushName',
      'display_name',
      'displayName',
      'name',
    ])

  const resolvedSenderJid = senderJid || (isFromMe ? 'me' : activeChatJid)
  const timestamp = normalizeWsTimestamp(parsed.timestamp)

  return {
    id: msgId || `ws-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    chat_jid: activeChatJid,
    sender_jid: resolvedSenderJid,
    sender_display_name: senderDisplay || undefined,
    content: content || '',
    media_type: hasMeaningfulMedia ? mediaType : '',
    timestamp,
    is_from_me: isFromMe,
    filename: '',
    url: '',
    file_length: 0,
  }
}

export function sortMessagesChronologically(messages: MessageInfo[]): MessageInfo[] {
  return [...messages].sort((left, right) => {
    const timeDiff = new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime()
    if (!Number.isNaN(timeDiff) && timeDiff !== 0) return timeDiff
    return String(left.id || '').localeCompare(String(right.id || ''))
  })
}

export function upsertMessageIntoCache<T extends ChatMessagesQueryData>(
  old: T | undefined,
  incoming: MessageInfo,
): T | undefined {
  if (!old) {
    return {
      data: [incoming],
    } as T
  }

  const currentList = Array.isArray(old.data) ? old.data : []
  const existingIndex = incoming.id
    ? currentList.findIndex((item) => item.id === incoming.id)
    : -1

  let nextList: MessageInfo[]
  if (existingIndex >= 0) {
    nextList = currentList.map((item, index) =>
      index === existingIndex
        ? {
            ...item,
            ...incoming,
            content: incoming.content || item.content,
            media_type: incoming.media_type || item.media_type,
            sender_display_name: incoming.sender_display_name || item.sender_display_name,
            timestamp: incoming.timestamp || item.timestamp,
            context_metadata: incoming.context_metadata || item.context_metadata,
          }
        : item,
    )
  } else {
    nextList = [...currentList, incoming]
  }

  return {
    ...old,
    data: sortMessagesChronologically(nextList),
  }
}

export function formatSenderLabel(message: MessageInfo): string {
  const display = senderDisplayName(message).trim()
  if (display && !display.includes('@')) return display
  const rawPart = (message.sender_jid || display).split('@')[0]?.split(':')[0]?.trim() || ''
  if (!rawPart) return 'Member'
  return cleanJidOrPhone(rawPart) || rawPart
}

export function formatWhatsAppDateDivider(timestamp: string): string {
  if (!timestamp || isZeroTime(timestamp)) return ''
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfMsgDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const diffDays = Math.round((startOfToday - startOfMsgDay) / 86_400_000)

  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'

  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  })
}

export function formatBubbleTime(timestamp: string): string {
  if (!timestamp || isZeroTime(timestamp)) return ''
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''

  const hours24 = date.getHours()
  const mins = String(date.getMinutes()).padStart(2, '0')
  const hour12 = hours24 % 12 || 12

  let period = 'at night'
  if (hours24 >= 5 && hours24 < 12) {
    period = 'in the morning'
  } else if (hours24 >= 12 && hours24 < 17) {
    period = 'in the afternoon'
  } else if (hours24 >= 17 && hours24 < 21) {
    period = 'in the evening'
  }

  return `${hour12}:${mins} ${period}`
}

export function dayKey(timestamp: string): string {
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

export function repliedToId(message: MessageInfo, localMap?: Record<string, string>): string | undefined {
  if (message.context_metadata) {
    try {
      const parsed = JSON.parse(message.context_metadata) as {
        replied_to_id?: string
        reply_to_id?: string
        reply_message_id?: string
        stanza_id?: string
      }
      const fromMeta =
        parsed.replied_to_id ||
        parsed.reply_to_id ||
        parsed.reply_message_id ||
        parsed.stanza_id
      if (fromMeta) return fromMeta
    } catch {
      // Ignore invalid JSON
    }
  }
  if (message.id && localMap?.[message.id]) {
    return localMap[message.id]
  }
  return undefined
}
