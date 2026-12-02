import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleUserRound, History, Loader2, Star } from 'lucide-react'
import {
  getChatMessages,
  requestChatHistory,
  type ChatInfo,
  type MessageInfo,
} from '@/api/chat'
import { sendText } from '@/api/send'
import { getUserAvatar } from '@/api/user'
import {
  avatarStyleFor,
  ChatAvatar,
  cleanJidOrPhone,
  hashSeed,
  isGroupJid,
} from '@/components/chats/chat-list-pane'
import {
  BUBBLE_BODY_TEXT,
  BubbleEditForm,
  DELETED_MESSAGE_TEXT,
  extractDeletedMessageIdsFromEvent,
  isServerMessageDeleted,
  MessageBubbleDropdown,
  useMessageActions,
  type LocalMessagePatch,
  type MessageActionKind,
} from '@/components/chats/message-actions-sheet'
import { MessageComposer } from '@/components/chats/message-composer'
import { chatMessagesQueryKey } from '@/features/chat/device-scope'
import { chatDisplayName, senderDisplayName } from '@/features/chat/display-name'
import { FormattedText } from '@/features/chat/formatted-text'
import { MessageMedia } from '@/features/chat/message-media'
import { ChatControls } from '@/features/chat/chat-controls'
import { useScheduleDraft } from '@/features/send/use-schedule-draft'
import { useActionMutation } from '@/hooks/use-action-mutation'
import { isMessageOrChatEvent, onWsEvent } from '@/lib/events'
import { isZeroTime } from '@/lib/format'
import { connectionPlaceholder, trackedQueryFn } from '@/lib/private-query'
import { cn } from '@/lib/utils'
import { useConnection } from '@/stores/connection'

const MESSAGE_PAGE_SIZE = 30
const HISTORY_POLL_MS = 3_000
const HISTORY_POLL_WINDOW_MS = 30_000

const SENDER_NAME_COLORS = [
  '#53bdeb',
  '#ff8a65',
  '#ba68c8',
  '#81c784',
  '#ffd54f',
  '#4dd0e1',
  '#f06292',
  '#aed581',
]

function senderColorFor(seed: string): string {
  return SENDER_NAME_COLORS[hashSeed(seed) % SENDER_NAME_COLORS.length]
}

function formatSenderLabel(message: MessageInfo): string {
  const display = senderDisplayName(message).trim()
  if (display && !display.includes('@')) return display
  const rawPart = (message.sender_jid || display).split('@')[0]?.split(':')[0]?.trim() || ''
  if (!rawPart) return 'Member'
  return cleanJidOrPhone(rawPart) || rawPart
}

function formatWhatsAppDateDivider(timestamp: string): string {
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

function formatBubbleTime(timestamp: string): string {
  if (!timestamp || isZeroTime(timestamp)) return ''
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''

  const hours24 = date.getHours()
  const mins = String(date.getMinutes()).padStart(2, '0')
  const hour12 = hours24 % 12 || 12
  const period = hours24 >= 12 ? 'at night' : 'in the morning'

  return `${hour12}:${mins} ${period}`
}

function sortMessagesChronologically(messages: MessageInfo[]): MessageInfo[] {
  return [...messages].sort((left, right) => {
    return new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime()
  })
}

function dayKey(timestamp: string): string {
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function repliedToId(message: MessageInfo): string | undefined {
  if (!message.context_metadata) return undefined
  try {
    return (JSON.parse(message.context_metadata) as { replied_to_id?: string }).replied_to_id
  } catch {
    return undefined
  }
}

function SenderAvatar({
  senderJid,
  label,
  deviceId,
}: {
  senderJid: string
  label: string
  deviceId: string
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const seed = senderJid || label

  const avatarQuery = useQuery({
    queryKey: ['group-sender-avatar', deviceId, senderJid, connectionId],
    queryFn: trackedQueryFn(connectionId, () =>
      getUserAvatar({ phone: senderJid }, deviceId),
    ),
    enabled: connectionId !== null && Boolean(senderJid),
    retry: false,
    staleTime: 5 * 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getUserAvatar>>>(connectionId),
  })

  const style = avatarStyleFor(seed)
  const avatarUrl = avatarQuery.data?.url

  return (
    <span
      className="mt-0.5 flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full"
      style={style}
      title={label}
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt={label} className="h-full w-full object-cover" />
      ) : (
        <CircleUserRound className="size-5 stroke-[2]" style={{ color: style.color }} />
      )}
    </span>
  )
}

function MessageBubble({
  message,
  quoted,
  deviceId,
  isGroup,
  patch,
  isEditing,
  onSaveEdit,
  onCancelEdit,
  onQuickReact,
  onSelectAction,
}: {
  message: MessageInfo
  quoted?: MessageInfo | null
  deviceId: string
  isGroup: boolean
  patch?: LocalMessagePatch
  isEditing: boolean
  onSaveEdit: (messageId: string, newText: string) => void
  onCancelEdit: () => void
  onQuickReact: (messageId: string, emoji: string) => void
  onSelectAction: (action: MessageActionKind, id: string) => void
}) {
  const isDeleted = Boolean(patch?.deleted) || isServerMessageDeleted(message)
  const hasMedia = !isDeleted && Boolean(message.media_type && message.media_type !== '')
  const showGroupMemberMeta = isGroup && !message.is_from_me
  const senderLabel = formatSenderLabel(message)
  const senderSeed = message.sender_jid || senderLabel
  const nameColor = senderColorFor(senderSeed)
  const timeLabel = formatBubbleTime(message.timestamp)

  const currentText = patch?.editedText !== undefined ? patch.editedText : message.content || ''
  const serverEmojis = (message.reactions ?? []).map((r) => r.emoji).filter(Boolean)
  const allEmojis = Array.from(new Set([...serverEmojis, ...(patch?.emojis ?? [])]))

  return (
    <div
      className={cn(
        'wa-msg-row',
        message.is_from_me ? 'outgoing' : 'incoming',
        showGroupMemberMeta && 'items-start gap-2',
      )}
    >
      {showGroupMemberMeta && (
        <SenderAvatar
          senderJid={message.sender_jid}
          label={senderLabel}
          deviceId={deviceId}
        />
      )}

      <div className="wa-bubble relative">
        <div className="wa-bubble-content">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              {!message.is_from_me && isGroup && (
                <p
                  className="mb-0.5 truncate text-xs font-semibold"
                  style={{ color: nameColor }}
                >
                  {senderLabel}
                </p>
              )}
            </div>

            {patch?.starred && !isDeleted && (
              <Star className="size-4 shrink-0 fill-[#25d366] text-[#25d366]" />
            )}

            {message.id && (
              <MessageBubbleDropdown
                messageId={message.id}
                isDeleted={isDeleted}
                onQuickReact={onQuickReact}
                onSelectAction={onSelectAction}
              />
            )}
          </div>

          {!isDeleted && quoted !== undefined && (
            <div className="mb-1 rounded-md border-l-2 border-[#25d366] bg-black/25 px-2 py-1 text-xs">
              {quoted ? (
                <>
                  <p
                    className="text-[11px] font-medium"
                    style={{
                      color: quoted.is_from_me
                        ? '#d1d5db'
                        : senderColorFor(quoted.sender_jid || formatSenderLabel(quoted)),
                    }}
                  >
                    {quoted.is_from_me ? 'You' : formatSenderLabel(quoted)}
                  </p>
                  <p className="line-clamp-2 break-words">
                    {quoted.content || quoted.media_type || 'Message'}
                  </p>
                </>
              ) : (
                <p className="italic text-[#d1d5db]">Reply to an earlier message</p>
              )}
            </div>
          )}

          {isDeleted ? (
            <p className={DELETED_MESSAGE_TEXT}>This message was deleted</p>
          ) : isEditing ? (
            <BubbleEditForm
              initialText={currentText}
              onSave={(newText) => onSaveEdit(message.id, newText)}
              onCancel={onCancelEdit}
            />
          ) : (
            <>
              {currentText && (
                <div className={BUBBLE_BODY_TEXT}>
                  <FormattedText text={currentText} />
                  {patch?.editedText !== undefined && (
                    <span className="ml-1.5 text-xs italic text-[#9aa0a6]">(edited)</span>
                  )}
                </div>
              )}
              {hasMedia && <MessageMedia message={message} deviceId={deviceId} />}
            </>
          )}

          {!isDeleted && allEmojis.length > 0 && (
            <div className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/35 px-2 py-0.5 text-sm">
              {allEmojis.map((emoji) => (
                <span key={emoji}>{emoji}</span>
              ))}
            </div>
          )}
        </div>

        {timeLabel && (
          <span className="wa-bubble-time select-none">{timeLabel}</span>
        )}
      </div>
    </div>
  )
}

export function ConnectedMessageView({ chat, deviceId }: { chat: ChatInfo; deviceId: string }) {
  const queryClient = useQueryClient()
  const connectionId = useConnection((state) => state.connectionId)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const messageInputRef = useRef<HTMLTextAreaElement>(null)

  const [search] = useState('')
  const [mediaOnly] = useState(false)
  const [offset, setOffset] = useState(0)
  const [draft, setDraft] = useState('')
  const [historyPollUntil, setHistoryPollUntil] = useState(0)
  const [patches, setPatches] = useState<Record<string, LocalMessagePatch>>({})
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null)
  const { draft: scheduleDraft, patch: patchSchedule, reset: resetSchedule } = useScheduleDraft()

  const { handleQuickReact, handleSaveEdit, handleSelectAction, actionModals } =
    useMessageActions({
      chatJid: chat.jid,
      deviceId,
      patches,
      setPatches,
      setEditingMessageId,
    })

  const filters = { search, mediaOnly, offset }
  const query = useQuery({
    queryKey: chatMessagesQueryKey(deviceId, chat.jid, filters, connectionId),
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(
        chat.jid,
        {
          search: search || undefined,
          media_only: mediaOnly || undefined,
          limit: MESSAGE_PAGE_SIZE,
          offset,
        },
        deviceId,
      ),
    ),
    enabled: connectionId !== null,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: () => (Date.now() < historyPollUntil ? HISTORY_POLL_MS : false),
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getChatMessages>>>(connectionId),
  })

  const { refetch } = query

  useEffect(() => {
    return onWsEvent((event) => {
      const deletedIds = extractDeletedMessageIdsFromEvent(event)
      if (deletedIds.length > 0) {
        setPatches((prev) => {
          const next = { ...prev }
          for (const id of deletedIds) {
            next[id] = { ...(next[id] ?? {}), deleted: true }
          }
          return next
        })
      }

      if (isMessageOrChatEvent(String(event.code || ''))) {
        void refetch()
      }
    })
  }, [refetch])

  const messages = useMemo(
    () => sortMessagesChronologically(query.data?.data ?? []),
    [query.data?.data],
  )
  const messagesById = useMemo(
    () => new Map(messages.map((message) => [message.id, message])),
    [messages],
  )
  const total = query.data?.pagination.total ?? 0
  const responseChat = query.data?.chat_info
  const resolvedChat = responseChat?.jid === chat.jid ? responseChat : chat
  const displayTitle = chatDisplayName(resolvedChat)
  const isGroup = isGroupJid(resolvedChat.jid)

  useLayoutEffect(() => {
    const el = messagesContainerRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, [chat.jid, messages])

  const sendMutation = useActionMutation(
    (message: string) => sendText({ phone: chat.jid, message, ...scheduleDraft }),
    {
      successMessage: (r) => (r.schedule_id ? r.status : 'Message sent'),
      onSuccess: () => {
        setDraft('')
        if (messageInputRef.current) {
          messageInputRef.current.style.height = 'auto'
        }
        resetSchedule()
        void queryClient.invalidateQueries({
          queryKey: ['chat-messages', deviceId, chat.jid],
        })
      },
    },
  )

  const historyMutation = useActionMutation(() => requestChatHistory(chat.jid, MESSAGE_PAGE_SIZE), {
    successMessage: 'Asked the phone for older messages; they appear once it answers',
    onSuccess: () => setHistoryPollUntil(Date.now() + HISTORY_POLL_WINDOW_MS),
  })

  const replyTarget = (message: MessageInfo) => {
    const id = repliedToId(message)
    return id === undefined ? undefined : (messagesById.get(id) ?? null)
  }

  return (
    <div className="wa-conversation-view">
      <div className="wa-conv-header">
        <div className="wa-conv-user">
          <ChatAvatar
            chat={resolvedChat}
            deviceId={deviceId}
            className="h-8 w-8 text-sm"
          />
          <div className="wa-conv-name">{displayTitle}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {offset > 0 && (
            <button
              type="button"
              className="wa-mini-btn"
              onClick={() => setOffset((prev) => Math.max(0, prev - MESSAGE_PAGE_SIZE))}
              title="Newer messages"
            >
              Newer
            </button>
          )}
          {offset + MESSAGE_PAGE_SIZE < total && (
            <button
              type="button"
              className="wa-mini-btn"
              onClick={() => setOffset((prev) => prev + MESSAGE_PAGE_SIZE)}
              title="Older messages"
            >
              Older
            </button>
          )}
          {total > 0 && offset + MESSAGE_PAGE_SIZE >= total && (
            <button
              type="button"
              className="wa-mini-btn"
              disabled={historyMutation.isPending}
              onClick={() => historyMutation.mutate(undefined)}
              title="Fetch older from phone"
            >
              <History className="size-3.5" />
            </button>
          )}
          <ChatControls chat={resolvedChat} />
        </div>
      </div>

      <div className="wa-right-card">
        <div ref={messagesContainerRef} className="wa-messages-container">
          {query.isLoading ? (
            <div className="flex justify-center p-6">
              <Loader2 className="size-5 animate-spin text-[#25d366]" />
            </div>
          ) : messages.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#9aa0a6]">
              No messages stored for this chat yet.
            </div>
          ) : (
            messages.map((message, index) => {
              const showDateSeparator =
                index === 0 || dayKey(message.timestamp) !== dayKey(messages[index - 1].timestamp)
              const dateLabel = formatWhatsAppDateDivider(message.timestamp)

              return (
                <div key={message.id} className="flex flex-col gap-1.5">
                  {showDateSeparator && dateLabel && (
                    <div className="wa-date-divider">{dateLabel}</div>
                  )}
                  <MessageBubble
                    message={message}
                    quoted={replyTarget(message)}
                    deviceId={deviceId}
                    isGroup={isGroup}
                    patch={patches[message.id]}
                    isEditing={editingMessageId === message.id}
                    onSaveEdit={handleSaveEdit}
                    onCancelEdit={() => setEditingMessageId(null)}
                    onQuickReact={handleQuickReact}
                    onSelectAction={handleSelectAction}
                  />
                </div>
              )
            })
          )}
        </div>

        <MessageComposer
          draft={draft}
          onDraftChange={setDraft}
          onSendMessage={(trimmed) => sendMutation.mutate(trimmed)}
          isSending={sendMutation.isPending}
          scheduleDraft={scheduleDraft}
          onPatchSchedule={patchSchedule}
          inputRef={messageInputRef}
        />
      </div>

      {actionModals}
    </div>
  )
}
