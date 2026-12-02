import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { getChatMessages, listChats, type ChatInfo, type MessageInfo } from '@/api/chat'
import { chatListQueryKey } from '@/features/chat/device-scope'
import { chatDisplayName, senderDisplayName } from '@/features/chat/display-name'
import { connectionPlaceholder, trackedQueryFn } from '@/lib/private-query'
import { cn } from '@/lib/utils'
import { useConnection } from '@/stores/connection'
import {
  ChatAvatar,
  formatWhatsAppListTime,
  hasChattedActivity,
  sortChatsNewestFirst,
} from '@/components/chats/direct-chats-section'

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

function extractGroupLastMessagePreview(chat: ChatInfo): {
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

function extractFallbackFromMessage(msg: MessageInfo | undefined): string {
  if (!msg) return ''
  return formatMessageWithSender({
    content: msg.content,
    media_type: msg.media_type,
    sender_display_name: msg.sender_display_name,
    sender_jid: msg.sender_jid,
    is_from_me: msg.is_from_me,
  })
}

function extractNewsletterLastMessagePreview(chat: ChatInfo): string {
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

function GroupChatRow({
  chat,
  deviceId,
  isActive,
  onSelect,
}: {
  chat: ChatInfo
  deviceId: string
  isActive: boolean
  onSelect: (chat: ChatInfo) => void
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const title = chatDisplayName(chat)
  const basePreview = useMemo(() => extractGroupLastMessagePreview(chat), [chat])

  const latestMsgQuery = useQuery({
    queryKey: ['group-last-sender-preview', deviceId, chat.jid, chat.last_message_time, connectionId],
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(chat.jid, { limit: 1 }, deviceId),
    ),
    enabled: connectionId !== null && !basePreview.hasSender,
    retry: false,
    staleTime: 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getChatMessages>>>(connectionId),
  })

  const latestMsg = latestMsgQuery.data?.data?.[0]
  const preview =
    (basePreview.hasSender ? basePreview.preview : extractFallbackFromMessage(latestMsg)) ||
    basePreview.preview

  return (
    <button
      type="button"
      onClick={() => onSelect(chat)}
      className={cn('wa-chat-item', isActive && 'active')}
    >
      <ChatAvatar chat={chat} deviceId={deviceId} />
      <span className="wa-chat-info">
        <span className="wa-chat-top">
          <span className="wa-chat-name">{title}</span>
          <span className="wa-chat-time">
            {formatWhatsAppListTime(chat.last_message_time)}
          </span>
        </span>
        {preview && <span className="wa-chat-preview">{preview}</span>}
      </span>
    </button>
  )
}

export function GroupChatsSection({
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
  onCountChange?: (count: number) => void
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const filters = { search, hasMedia, offset }

  const query = useQuery({
    queryKey: chatListQueryKey(deviceId, filters, connectionId),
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
    placeholderData: connectionPlaceholder<Awaited<ReturnType<typeof listChats>>>(connectionId),
  })

  const groupChats = useMemo(() => {
    const filtered = (query.data?.data ?? []).filter(
      (chat) => isGroupChat(chat) && hasChattedActivity(chat),
    )
    return sortChatsNewestFirst(filtered)
  }, [query.data?.data])

  useEffect(() => {
    onCountChange?.(groupChats.length)
  }, [groupChats.length, onCountChange])

  return (
    <div>
      <div className="wa-section-label">Groups</div>
      {query.isLoading ? (
        <div className="flex justify-center p-4">
          <Loader2 className="size-5 animate-spin text-[#25d366]" />
        </div>
      ) : groupChats.length === 0 ? (
        <p className="px-3 py-2 text-xs text-[#9aa0a6]">No active groups yet</p>
      ) : (
        groupChats.map((chat) => (
          <GroupChatRow
            key={chat.jid}
            chat={chat}
            deviceId={deviceId}
            isActive={selectedJid === chat.jid}
            onSelect={onSelect}
          />
        ))
      )}
    </div>
  )
}

export function NewsletterChatsSection({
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
  onCountChange?: (count: number) => void
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const filters = { search, hasMedia, offset }

  const query = useQuery({
    queryKey: chatListQueryKey(deviceId, filters, connectionId),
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
    placeholderData: connectionPlaceholder<Awaited<ReturnType<typeof listChats>>>(connectionId),
  })

  const newsletterChats = useMemo(() => {
    const filtered = (query.data?.data ?? []).filter(
      (chat) => isNewsletterChat(chat) && hasChattedActivity(chat),
    )
    return sortChatsNewestFirst(filtered)
  }, [query.data?.data])

  useEffect(() => {
    onCountChange?.(newsletterChats.length)
  }, [newsletterChats.length, onCountChange])

  return (
    <div>
      <div className="wa-section-label">Newsletters</div>
      {query.isLoading ? (
        <div className="flex justify-center p-4">
          <Loader2 className="size-5 animate-spin text-[#25d366]" />
        </div>
      ) : newsletterChats.length === 0 ? (
        <p className="px-3 py-2 text-xs text-[#9aa0a6]">No active newsletters yet</p>
      ) : (
        newsletterChats.map((chat) => {
          const title = chatDisplayName(chat)
          const isActive = selectedJid === chat.jid
          const preview = extractNewsletterLastMessagePreview(chat)

          return (
            <button
              key={chat.jid}
              type="button"
              onClick={() => onSelect(chat)}
              className={cn('wa-chat-item', isActive && 'active')}
            >
              <ChatAvatar chat={chat} deviceId={deviceId} />
              <span className="wa-chat-info">
                <span className="wa-chat-top">
                  <span className="wa-chat-name">{title}</span>
                  <span className="wa-chat-time">
                    {formatWhatsAppListTime(chat.last_message_time)}
                  </span>
                </span>
                {preview && <span className="wa-chat-preview">{preview}</span>}
              </span>
            </button>
          )
        })
      )}
    </div>
  )
}
