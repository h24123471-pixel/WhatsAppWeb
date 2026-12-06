import type { Pagination } from './types'
import { http, results } from '../lib/http'

export interface ChatInfo {
  jid: string
  name: string
  last_message_time: string
  last_message_text?: string
  ephemeral_expiration: number
  created_at: string
  updated_at: string
  archived: boolean
  pinned?: boolean
  is_pinned?: boolean
  unread_count?: number
  unreadCount?: number
  unread?: number | boolean
}

export interface ReactionInfo {
  emoji: string
  sender_jid: string
  sender_display_name?: string
  is_from_me: boolean
  timestamp: string
}

export interface MessageInfo {
  id: string
  chat_jid: string
  sender_jid: string
  sender_display_name?: string
  content: string
  timestamp: string
  is_from_me: boolean
  media_type: string
  reactions?: ReactionInfo[]
  /** JSON such as {"replied_to_id":"3EB0..."} when the message is a reply. */
  context_metadata?: string
  filename: string
  url: string
  file_length: number
}

export interface ListChatsParams {
  limit?: number
  offset?: number
  search?: string
  has_media?: boolean
}

export interface ChatMessagesParams {
  limit?: number
  offset?: number
  search?: string
  media_only?: boolean
  is_from_me?: boolean
  start_time?: string
  end_time?: string
}

const enc = encodeURIComponent

function deviceHeaders(deviceId?: string) {
  const trimmed = deviceId?.trim()
  return trimmed ? { 'X-Device-Id': encodeURIComponent(trimmed) } : undefined
}

export function normalizeChatUnreadCount(chat: ChatInfo): number {
  if (typeof chat.unread_count === 'number' && Number.isFinite(chat.unread_count) && chat.unread_count > 0) {
    return Math.floor(chat.unread_count)
  }
  if (typeof chat.unreadCount === 'number' && Number.isFinite(chat.unreadCount) && chat.unreadCount > 0) {
    return Math.floor(chat.unreadCount)
  }
  if (typeof chat.unread === 'number' && Number.isFinite(chat.unread) && chat.unread > 0) {
    return Math.floor(chat.unread)
  }
  if (chat.unread === true) {
    return 1
  }
  return 0
}

export function listChats(params: ListChatsParams, deviceId: string) {
  return results<{ data: ChatInfo[]; pagination: Pagination }>(
    http.get('/chats', {
      params,
      headers: deviceHeaders(deviceId),
    }),
  )
}

export function getChatMessages(chatJid: string, params: ChatMessagesParams, deviceId: string) {
  return results<{ data: MessageInfo[]; pagination: Pagination; chat_info: ChatInfo }>(
    http.get(`/chat/${enc(chatJid)}/messages`, {
      params,
      headers: deviceHeaders(deviceId),
    }),
  )
}

export function pinChat(chatJid: string, pinned: boolean, deviceId?: string) {
  return results(
    http.post(
      `/chat/${enc(chatJid)}/pin`,
      { pinned },
      { headers: deviceHeaders(deviceId) },
    ),
  )
}

export function archiveChat(chatJid: string, archived: boolean, deviceId?: string) {
  return results(
    http.post(
      `/chat/${enc(chatJid)}/archive`,
      { archived },
      { headers: deviceHeaders(deviceId) },
    ),
  )
}

/** Asks the phone for older messages; they arrive later through history sync. */
export function requestChatHistory(chatJid: string, count: number, deviceId?: string) {
  return results(
    http.post(
      `/chat/${enc(chatJid)}/history`,
      { count },
      { headers: deviceHeaders(deviceId) },
    ),
  )
}

export function setDisappearing(chatJid: string, timer_seconds: number, deviceId?: string) {
  return results(
    http.post(
      `/chat/${enc(chatJid)}/disappearing`,
      { timer_seconds },
      { headers: deviceHeaders(deviceId) },
    ),
  )
}
