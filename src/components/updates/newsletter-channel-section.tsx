import { useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BadgeCheck, Loader2, Radio, Send } from 'lucide-react'
import { getChatMessages, listChats, type ChatInfo, type MessageInfo } from '@/api/chat'
import type { NewsletterMetadata } from '@/api/newsletter'
import { sendText } from '@/api/send'
import { getUserAvatar } from '@/api/user'
import { chatListQueryKey, chatMessagesQueryKey } from '@/features/chat/device-scope'
import { chatDisplayName, senderDisplayName } from '@/features/chat/display-name'
import { FormattedText } from '@/features/chat/formatted-text'
import { MessageMedia } from '@/features/chat/message-media'
import { ChatControls } from '@/features/chat/chat-controls'
import { channelName, useFollowedNewsletters } from '@/features/newsletter/channel'
import { useActionMutation } from '@/hooks/use-action-mutation'
import { isZeroTime } from '@/lib/format'
import { connectionPlaceholder, trackedQueryFn } from '@/lib/private-query'
import { cn } from '@/lib/utils'
import { useConnection } from '@/stores/connection'

const MESSAGE_PAGE_SIZE = 30
const FULL_LIST_FILTERS = { search: '', hasMedia: false, offset: 0 }
const MESSAGE_FILTERS = { search: '', mediaOnly: false, offset: 0 }
const countFormat = new Intl.NumberFormat(undefined, { notation: 'compact' })
const shortDayMonthYearFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

function isNewsletterChannel(chat: ChatInfo): boolean {
  return chat.jid.toLowerCase().endsWith('@newsletter')
}

function resolveNewsletterTitle(chat: ChatInfo, meta?: NewsletterMetadata): string {
  if (meta) {
    return channelName(meta)
  }
  if (chat.name?.trim()) {
    return chat.name.trim()
  }
  const display = chatDisplayName(chat)
  return display && display !== chat.jid ? display : chat.jid.split('@')[0] || chat.jid
}

function resolveNewsletterFollowersLabel(meta?: NewsletterMetadata): string | null {
  const subscribers = Number(meta?.thread_metadata?.subscribers_count)
  if (subscribers > 0) {
    return `${countFormat.format(subscribers)} followers`
  }
  return null
}

function resolveNewsletterSubtitle(meta?: NewsletterMetadata): string {
  return resolveNewsletterFollowersLabel(meta) ?? 'Channel'
}

function sortMessagesChronologically(messages: MessageInfo[]): MessageInfo[] {
  return [...messages].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
}

function formatClockHHmm(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

function formatChannelRelativeTime(timestamp: string | undefined): string {
  if (!timestamp || isZeroTime(timestamp)) return ''
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) return ''

  const diffMs = Math.max(0, Date.now() - parsed.getTime())
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffSeconds < 60) return 'now'
  if (diffMinutes < 60) return `${diffMinutes}min`
  if (diffHours < 24) return `${diffHours}h`
  if (diffDays < 7) return `${diffDays}d`
  return shortDayMonthYearFormat.format(parsed)
}

function formatChannelMessageMetaTime(timestamp: string | undefined): string {
  if (!timestamp || isZeroTime(timestamp)) return ''
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) return ''

  const clock = formatClockHHmm(parsed)
  const diffMs = Math.max(0, Date.now() - parsed.getTime())
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffSeconds < 60) return `now · ${clock}`
  if (diffMinutes < 60) return `${diffMinutes}min · ${clock}`
  if (diffHours < 24) return `${diffHours}h · ${clock}`
  if (diffDays < 7) return `${diffDays}d · ${clock}`
  return `${shortDayMonthYearFormat.format(parsed)} · ${clock}`
}

export function NewsletterAvatar({
  chat,
  meta,
  deviceId,
  className,
}: {
  chat: ChatInfo
  meta?: NewsletterMetadata
  deviceId: string
  className?: string
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const title = resolveNewsletterTitle(chat, meta)

  const avatarQuery = useQuery({
    queryKey: ['newsletter-avatar', deviceId, chat.jid, connectionId],
    queryFn: trackedQueryFn(connectionId, () =>
      getUserAvatar({ phone: chat.jid }, deviceId),
    ),
    enabled: connectionId !== null && Boolean(chat.jid),
    retry: false,
    staleTime: 5 * 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getUserAvatar>>>(connectionId),
  })

  const avatarUrl = avatarQuery.data?.url

  return (
    <span
      className={cn(
        'wa-avatar overflow-hidden bg-[#193827] text-[#25d366]',
        className,
      )}
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt={title} className="h-full w-full object-cover" />
      ) : (
        <Radio className="size-4" />
      )}
    </span>
  )
}

export function ChannelDetailPane({
  chat,
  meta,
  deviceId,
}: {
  chat: ChatInfo
  meta?: NewsletterMetadata
  deviceId: string
}) {
  const queryClient = useQueryClient()
  const connectionId = useConnection((state) => state.connectionId)
  const containerRef = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState('')

  const query = useQuery({
    queryKey: chatMessagesQueryKey(deviceId, chat.jid, MESSAGE_FILTERS, connectionId),
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(chat.jid, { limit: MESSAGE_PAGE_SIZE, offset: 0 }, deviceId),
    ),
    enabled: connectionId !== null,
    placeholderData: connectionPlaceholder<Awaited<ReturnType<typeof getChatMessages>>>(connectionId),
  })

  const messages = useMemo(
    () => sortMessagesChronologically(query.data?.data ?? []),
    [query.data?.data],
  )
  const responseChat = query.data?.chat_info
  const resolvedChat = responseChat?.jid === chat.jid ? { ...chat, ...responseChat } : chat
  const title = resolveNewsletterTitle(resolvedChat, meta)
  const isVerified = meta?.thread_metadata?.verification === 'verified'
  const followersLabel = resolveNewsletterFollowersLabel(meta)

  useLayoutEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight
    }
  }, [chat.jid, messages])

  const sendMutation = useActionMutation(
    (message: string) => sendText({ phone: chat.jid, message }),
    {
      successMessage: 'Channel post sent',
      onSuccess: () => {
        setDraft('')
        void queryClient.invalidateQueries({ queryKey: ['chat-messages', deviceId, chat.jid] })
      },
    },
  )

  const onSend = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed || sendMutation.isPending) return
    sendMutation.mutate(trimmed)
  }

  return (
    <div className="wa-conversation-view">
      <div className="wa-conv-header">
        <div className="wa-conv-user">
          <NewsletterAvatar
            chat={resolvedChat}
            meta={meta}
            deviceId={deviceId}
            className="h-8 w-8 text-sm"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <div className="wa-conv-name">{title}</div>
              {isVerified && <BadgeCheck className="size-4 shrink-0 text-[#25d366]" />}
            </div>
            {followersLabel && (
              <div className="truncate text-[11px] leading-tight text-[#9aa0a6]">
                {followersLabel}
              </div>
            )}
          </div>
        </div>
        <ChatControls chat={resolvedChat} />
      </div>

      <div className="wa-right-card">
        <div ref={containerRef} className="wa-messages-container">
          {query.isLoading ? (
            <div className="flex justify-center p-6">
              <Loader2 className="size-5 animate-spin text-[#25d366]" />
            </div>
          ) : messages.length === 0 ? (
            <p className="p-6 text-center text-sm text-[#9aa0a6]">No channel updates found.</p>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={cn('wa-msg-row', msg.is_from_me ? 'outgoing' : 'incoming')}>
                <div className="wa-bubble">
                  {!msg.is_from_me && (
                    <p className="mb-0.5 font-mono text-[11px] text-[#9aa0a6]">
                      {senderDisplayName(msg)}
                    </p>
                  )}
                  {msg.content && <FormattedText text={msg.content} />}
                  {msg.media_type && <MessageMedia message={msg} deviceId={deviceId} />}
                </div>
                <span className="wa-msg-meta">{formatChannelMessageMetaTime(msg.timestamp)}</span>
              </div>
            ))
          )}
        </div>

        <form className="wa-composer-wrap" onSubmit={onSend}>
          <div className="wa-composer-row">
            <div className="wa-input-pill">
              <input
                type="text"
                placeholder="Post to channel..."
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
            </div>
            <button
              type="submit"
              disabled={sendMutation.isPending || !draft.trim()}
              className={cn('wa-send-btn', draft.trim().length > 0 && 'ready-send')}
            >
              {sendMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function NewsletterChannelSection({
  deviceId,
  selectedJid,
  onSelectChannel,
}: {
  deviceId: string
  selectedJid: string | null
  onSelectChannel: (chat: ChatInfo, meta?: NewsletterMetadata) => void
}) {
  const connectionId = useConnection((state) => state.connectionId)

  const query = useQuery({
    queryKey: chatListQueryKey(deviceId, FULL_LIST_FILTERS, connectionId),
    queryFn: trackedQueryFn(connectionId, () => listChats({ limit: 150, offset: 0 }, deviceId)),
    enabled: Boolean(deviceId) && connectionId !== null,
    placeholderData: connectionPlaceholder<Awaited<ReturnType<typeof listChats>>>(connectionId),
  })

  const newslettersQuery = useFollowedNewsletters()

  const newsletterMetaByJid = useMemo(() => {
    const map = new Map<string, NewsletterMetadata>()
    const items = newslettersQuery.data?.data ?? []
    for (const item of items) {
      if (item.id) {
        map.set(item.id.toLowerCase(), item)
      }
    }
    return map
  }, [newslettersQuery.data?.data])

  const allItems = query.data?.data ?? []

  const channelChats = useMemo(() => {
    const byJid = new Map<string, ChatInfo>()

    for (const chat of allItems) {
      if (isNewsletterChannel(chat)) {
        const meta = newsletterMetaByJid.get(chat.jid.toLowerCase())
        byJid.set(chat.jid.toLowerCase(), {
          ...chat,
          name: chat.name || (meta ? channelName(meta) : chat.name),
        })
      }
    }

    for (const [jidKey, meta] of newsletterMetaByJid.entries()) {
      if (!byJid.has(jidKey)) {
        byJid.set(jidKey, {
          jid: meta.id,
          name: channelName(meta),
          last_message_time: '',
        } as ChatInfo)
      }
    }

    return Array.from(byJid.values())
  }, [allItems, newsletterMetaByJid])

  return (
    <div>
      <div className="wa-section-label">Channels</div>
      {query.isLoading || newslettersQuery.isLoading ? (
        <div className="flex justify-center p-4">
          <Loader2 className="size-5 animate-spin text-[#25d366]" />
        </div>
      ) : channelChats.length === 0 ? (
        <p className="px-3 py-2 text-xs text-[#9aa0a6]">No channels yet.</p>
      ) : (
        channelChats.map((chat) => {
          const meta = newsletterMetaByJid.get(chat.jid.toLowerCase())
          const title = resolveNewsletterTitle(chat, meta)
          const subtitle = resolveNewsletterSubtitle(meta)
          const isVerified = meta?.thread_metadata?.verification === 'verified'
          const isSelected = selectedJid === chat.jid

          return (
            <button
              key={chat.jid}
              type="button"
              onClick={() => onSelectChannel(chat, meta)}
              className={cn('wa-chat-item', isSelected && 'active')}
            >
              <NewsletterAvatar chat={chat} meta={meta} deviceId={deviceId} />
              <span className="wa-chat-info">
                <span className="wa-chat-top">
                  <span className="flex min-w-0 items-center gap-1">
                    <span className="wa-chat-name">{title}</span>
                    {isVerified && (
                      <BadgeCheck className="size-3.5 shrink-0 text-[#25d366]" />
                    )}
                  </span>
                  <span className="wa-chat-time">
                    {formatChannelRelativeTime(chat.last_message_time)}
                  </span>
                </span>
                <span className="wa-chat-preview">{subtitle}</span>
              </span>
            </button>
          )
        })
      )}
    </div>
  )
}
