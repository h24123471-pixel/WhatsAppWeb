export type WsEventCode =
  | 'WS_CONNECTED'
  | 'WS_RECONNECTED'
  | 'LOGIN_SUCCESS'
  | 'LIST_DEVICES'
  | 'DEVICE_REMOVED'
  | 'DEVICE_LOGGED_OUT'
  | 'DEVICE_STREAM_REPLACED'
  | 'DEVICE_TEMPORARY_BAN'
  | 'DEVICE_REACHOUT_TIMELOCK'
  | 'PASSKEY_REQUEST'
  | 'PASSKEY_CONFIRMATION'
  | 'PASSKEY_ERROR'
  | 'DEVICE_WEBHOOK_UPDATED'
  | 'DEVICE_WEBHOOK_CONFIG_UPDATED'
  | 'MESSAGE'
  | 'NEW_MESSAGE'
  | 'INCOMING_MESSAGE'
  | 'MESSAGE_RECEIVED'
  | 'MESSAGE_SENT'
  | 'MESSAGE_UPDATED'
  | 'MESSAGE_EDITED'
  | 'MESSAGE_DELETED'
  | 'MESSAGE_REVOKED'
  | 'MESSAGE_REACTION'
  | 'REACTION_UPDATED'
  | 'MESSAGE_READ'
  | 'MESSAGE_DELIVERED'
  | 'RECEIPT_UPDATED'
  | 'READ_RECEIPT'
  | 'CHAT_UPDATED'
  | 'CHAT_MESSAGE'
  | 'CHAT_LIST_UPDATED'
  | 'CHAT_CLEARED'
  | 'CHAT_ARCHIVED'
  | 'CHAT_PINNED'
  | 'CHAT_MUTED'
  | 'PRESENCE_UPDATED'
  | 'USER_PRESENCE'
  | 'TYPING'
  | 'CHAT_TYPING'
  | 'AVATAR_UPDATED'
  | 'PROFILE_PICTURE_UPDATED'
  | 'DP_UPDATED'
  | 'PROFILE_UPDATED'
  | 'CONTACT_UPDATED'
  | 'CONTACTS_SYNCED'
  | 'STATUS_UPDATED'
  | 'NEWSLETTER_UPDATED'
  | 'UPDATES_SYNCED'
  | (string & {})

export type WsEventCategory =
  | 'message'
  | 'chat'
  | 'edit'
  | 'delete'
  | 'reaction'
  | 'receipt'
  | 'presence'
  | 'avatar'
  | 'profile'
  | 'updates'
  | 'device'
  | 'sync'
  | 'other'

export interface WsEvent {
  code: WsEventCode
  message: string
  result: unknown
}

export interface ParsedWsPayload {
  deviceId: string | null
  chatJid: string | null
  senderJid: string | null
  messageId: string | null
  avatarUrl: string | null
  displayName: string | null
  statusText: string | null
  reaction: string | null
  receiptState: 'sent' | 'delivered' | 'read' | 'played' | null
  presenceState: 'online' | 'offline' | 'typing' | 'recording' | 'paused' | null
  unreadCount: number | null
  timestamp: number | null
  raw: Record<string, unknown> | null
}

type Handler = (event: WsEvent) => void

const handlers = new Set<Handler>()

function normalizeEventCode(code: string): string {
  return code.replace(/[._-]+/g, '_').toUpperCase()
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function pickString(
  records: Array<Record<string, unknown>>,
  keys: string[],
): string | null {
  for (const rec of records) {
    for (const key of keys) {
      const val = rec[key]
      if (typeof val === 'string' && val.trim().length > 0) {
        return val.trim()
      }
    }
  }
  return null
}

function pickNumber(
  records: Array<Record<string, unknown>>,
  keys: string[],
): number | null {
  for (const rec of records) {
    for (const key of keys) {
      const val = rec[key]
      if (typeof val === 'number' && Number.isFinite(val)) return val
      if (typeof val === 'string' && val.trim().length > 0) {
        const parsed = Number(val)
        if (Number.isFinite(parsed)) return parsed
      }
    }
  }
  return null
}

export function extractEventFields(result: unknown): ParsedWsPayload {
  const root = asRecord(result)
  const nestedData = root ? asRecord(root.data) : null
  const nestedPayload = root ? asRecord(root.payload) : null
  const nestedMessage = root ? asRecord(root.message) : null
  const records = [root, nestedData, nestedPayload, nestedMessage].filter(
    (item): item is Record<string, unknown> => item !== null,
  )

  const deviceId = pickString(records, ['device_id', 'deviceId'])
  const chatJid = pickString(records, [
    'chat_jid',
    'chatJid',
    'jid',
    'remote_jid',
    'remoteJid',
    'conversation_jid',
  ])
  const senderJid = pickString(records, [
    'sender_jid',
    'senderJid',
    'participant',
    'from',
    'sender',
  ])
  const messageId = pickString(records, [
    'message_id',
    'messageId',
    'id',
    'stanza_id',
    'stanzaId',
  ])
  const avatarUrl = pickString(records, [
    'avatar_url',
    'avatarUrl',
    'picture_url',
    'pictureUrl',
    'profile_picture',
    'profilePicture',
    'url',
    'img_url',
  ])
  const displayName = pickString(records, [
    'display_name',
    'displayName',
    'push_name',
    'pushName',
    'name',
    'verified_name',
  ])
  const statusText = pickString(records, [
    'status',
    'state',
    'presence',
    'receipt_type',
    'receiptType',
  ])
  const reaction = pickString(records, ['reaction', 'emoji', 'text'])
  const unreadCount = pickNumber(records, ['unread_count', 'unreadCount', 'unread'])
  const timestamp = pickNumber(records, ['timestamp', 'time', 'ts', 'created_at', 'updated_at'])

  let receiptState: ParsedWsPayload['receiptState'] = null
  const receiptHint = (statusText ?? '').toLowerCase()
  if (receiptHint.includes('play') || receiptHint.includes('listen')) {
    receiptState = 'played'
  } else if (receiptHint.includes('read') || receiptHint.includes('seen')) {
    receiptState = 'read'
  } else if (receiptHint.includes('deliver') || receiptHint.includes('ack')) {
    receiptState = 'delivered'
  } else if (receiptHint.includes('sent')) {
    receiptState = 'sent'
  }

  let presenceState: ParsedWsPayload['presenceState'] = null
  if (receiptHint.includes('record') || receiptHint.includes('audio')) {
    presenceState = 'recording'
  } else if (receiptHint.includes('typ') || receiptHint.includes('compos')) {
    presenceState = 'typing'
  } else if (receiptHint.includes('online') || receiptHint.includes('available')) {
    presenceState = 'online'
  } else if (receiptHint.includes('offline') || receiptHint.includes('unavail')) {
    presenceState = 'offline'
  } else if (receiptHint.includes('paus') || receiptHint.includes('idle')) {
    presenceState = 'paused'
  }

  return {
    deviceId,
    chatJid,
    senderJid,
    messageId,
    avatarUrl,
    displayName,
    statusText,
    reaction,
    receiptState,
    presenceState,
    unreadCount,
    timestamp,
    raw: root,
  }
}

export function classifyWsEvent(code: string): WsEventCategory {
  const n = normalizeEventCode(code)

  if (n === 'WS_CONNECTED' || n === 'WS_RECONNECTED') return 'sync'
  if (
    n.includes('DELETE') ||
    n.includes('REVOKE') ||
    n.includes('CLEAR')
  ) {
    return 'delete'
  }
  if (n.includes('EDIT')) return 'edit'
  if (n.includes('REACTION')) return 'reaction'
  if (
    n.includes('RECEIPT') ||
    n.includes('READ') ||
    n.includes('DELIVER') ||
    n.includes('SEEN') ||
    n.includes('ACK')
  ) {
    return 'receipt'
  }
  if (
    n.includes('PRESENCE') ||
    n.includes('TYPING') ||
    n.includes('ONLINE') ||
    n.includes('OFFLINE') ||
    n.includes('RECORDING')
  ) {
    return 'presence'
  }
  if (
    n.includes('AVATAR') ||
    n.includes('PICTURE') ||
    n.includes('DP_') ||
    n === 'DP'
  ) {
    return 'avatar'
  }
  if (n.includes('PROFILE') || n.includes('CONTACT')) return 'profile'
  if (
    n.includes('STATUS') ||
    n.includes('NEWSLETTER') ||
    n.includes('UPDATE') ||
    n.includes('CHANNEL')
  ) {
    return 'updates'
  }
  if (
    n.includes('DEVICE') ||
    n.includes('LOGIN') ||
    n.includes('PASSKEY') ||
    n.includes('PAIR')
  ) {
    return 'device'
  }
  if (n.includes('MESSAGE') || n.includes('MSG')) return 'message'
  if (n.includes('CHAT')) return 'chat'

  return 'other'
}

export function isMessageOrChatEvent(code: string): boolean {
  const category = classifyWsEvent(code)
  return (
    category === 'message' ||
    category === 'chat' ||
    category === 'edit' ||
    category === 'delete' ||
    category === 'reaction' ||
    category === 'receipt'
  )
}

export function isAvatarOrProfileEvent(code: string): boolean {
  const category = classifyWsEvent(code)
  return category === 'avatar' || category === 'profile'
}

export function isPresenceEvent(code: string): boolean {
  return classifyWsEvent(code) === 'presence'
}

export function isReceiptEvent(code: string): boolean {
  return classifyWsEvent(code) === 'receipt'
}

export function isReactionEvent(code: string): boolean {
  return classifyWsEvent(code) === 'reaction'
}

export function isEditOrDeleteEvent(code: string): boolean {
  const category = classifyWsEvent(code)
  return category === 'edit' || category === 'delete'
}

export function isUpdatesEvent(code: string): boolean {
  return classifyWsEvent(code) === 'updates'
}

export function isDeviceLifecycleEvent(code: string): boolean {
  return classifyWsEvent(code) === 'device'
}

export function onWsEvent(handler: Handler): () => void {
  handlers.add(handler)
  return () => handlers.delete(handler)
}

export function emitWsEvent(event: WsEvent): void {
  for (const handler of handlers) handler(event)
}
