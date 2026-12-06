import type { ChatInfo } from '../../api/chat'

export interface ChatListFilters {
  search: string
  hasMedia: boolean
  offset: number
}

export interface ChatMessagesFilters {
  search: string
  mediaOnly: boolean
  offset: number
}

export interface ChatSelection {
  deviceId: string
  chat: ChatInfo
}

function normalizeScope(connectionId: string | null | undefined): string {
  const clean = connectionId?.trim()
  return clean && clean.length > 0 ? clean : 'default-scope'
}

function normalizeDevice(deviceId: string): string {
  return deviceId.trim() || 'default-device'
}

function normalizeListFilters(filters: ChatListFilters): ChatListFilters {
  return {
    search: filters.search.trim(),
    hasMedia: Boolean(filters.hasMedia),
    offset: Math.max(0, Number.isFinite(filters.offset) ? filters.offset : 0),
  }
}

function normalizeMessageFilters(filters: ChatMessagesFilters): ChatMessagesFilters {
  return {
    search: filters.search.trim(),
    mediaOnly: Boolean(filters.mediaOnly),
    offset: Math.max(0, Number.isFinite(filters.offset) ? filters.offset : 0),
  }
}

export function chatListQueryKey(
  deviceId: string,
  filters: ChatListFilters,
  connectionId?: string | null,
) {
  return [
    'chats',
    normalizeDevice(deviceId),
    normalizeListFilters(filters),
    normalizeScope(connectionId),
  ] as const
}

export function chatMessagesQueryKey(
  deviceId: string,
  chatJid: string,
  filters: ChatMessagesFilters,
  connectionId?: string | null,
) {
  return [
    'chat-messages',
    normalizeDevice(deviceId),
    chatJid.trim(),
    normalizeMessageFilters(filters),
    normalizeScope(connectionId),
  ] as const
}

export function messageMediaQueryKey(
  deviceId: string,
  messageId: string,
  chatJid: string,
  connectionId?: string | null,
) {
  return [
    'media',
    normalizeDevice(deviceId),
    messageId.trim(),
    chatJid.trim(),
    normalizeScope(connectionId),
  ] as const
}

export function chatAvatarQueryKey(
  deviceId: string,
  jid: string,
  connectionId?: string | null,
) {
  return [
    'chat-avatar',
    normalizeDevice(deviceId),
    jid.trim(),
    normalizeScope(connectionId),
  ] as const
}

export function chatPresenceQueryKey(
  deviceId: string,
  jid: string,
  connectionId?: string | null,
) {
  return [
    'chat-presence',
    normalizeDevice(deviceId),
    jid.trim(),
    normalizeScope(connectionId),
  ] as const
}

export function selectedChatForDevice(
  selection: ChatSelection | null,
  deviceId: string | null,
): ChatInfo | null {
  if (!selection || !deviceId) return null
  return selection.deviceId === deviceId ? selection.chat : null
}

export function sameChatSelection(
  a: ChatSelection | null,
  b: ChatSelection | null,
): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return a.deviceId === b.deviceId && a.chat.jid === b.chat.jid
}
