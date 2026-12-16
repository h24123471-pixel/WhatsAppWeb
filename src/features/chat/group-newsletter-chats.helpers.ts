import type { ChatInfo, MessageInfo } from '../../api/chat'
import { senderDisplayName } from './display-name'

export function isGroupChat(chat: ChatInfo): boolean {
  return chat.jid.toLowerCase().endsWith('@g.us')
}

export function isNewsletterChat(chat: ChatInfo): boolean {
  return chat.jid.toLowerCase().endsWith('@newsletter')
}

function cleanJidOrPhone(raw: string): string {
  const base = raw.split('@')[0]?.split(':')[0]?.trim() || ''
  if (!base) return ''
  return /^\d{7,15}$/.test(base) ? `+${base}` : base
}

function formatPreviewKind(content?: string, mediaType?: string): string {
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

export function extractGroupLastMessagePreview(chat: ChatInfo): {
  preview: string
  hasSender: boolean
} {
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

  const isFromMe = Boolean(raw.last_message_is_from_me ?? raw.last_message?.is_from_me)
  const senderName =
    raw.last_message_sender_name?.trim() ||
    raw.last_message_sender?.trim() ||
    raw.last_message?.sender_display_name?.trim() ||
    (raw.last_message_sender_jid ? cleanJidOrPhone(raw.last_message_sender_jid) : '') ||
    (raw.last_message?.sender_jid ? cleanJidOrPhone(raw.last_message.sender_jid) : '')

  const msgBody = formatPreviewKind(
    raw.last_message_text || raw.last_message?.content || raw.last_message?.text,
    raw.last_message?.media_type,
  )

  if (isFromMe && msgBody) {
    return { preview: `You: ${msgBody}`, hasSender: true }
  }

  if (senderName && msgBody) {
    return { preview: `${senderName}: ${msgBody}`, hasSender: true }
  }

  return { preview: msgBody, hasSender: false }
}

export function extractFallbackFromMessage(msg: MessageInfo | undefined): string {
  if (!msg) return ''
  return formatMessageWithSender({
    content: msg.content,
    media_type: msg.media_type,
    sender_display_name: msg.sender_display_name,
    sender_jid: msg.sender_jid,
    is_from_me: msg.is_from_me,
  })
}

export function extractNewsletterLastMessagePreview(chat: ChatInfo): string {
  const raw = chat as ChatInfo & {
    last_message_text?: string
    last_message?: {
      content?: string
      text?: string
      media_type?: string
    } | null
  }

  return formatPreviewKind(
    raw.last_message_text || raw.last_message?.content || raw.last_message?.text,
    raw.last_message?.media_type,
  )
}
