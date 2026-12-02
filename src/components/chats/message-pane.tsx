import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import {
  ActivityIndicator,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getChatMessages,
  requestChatHistory,
  type ChatInfo,
  type MessageInfo,
} from '../../api/chat'
import { sendText } from '../../api/send'
import { getUserAvatar } from '../../api/user'
import {
  ChatAvatar,
  cleanJidOrPhone,
  hashSeed,
  isGroupJid,
} from './chat-list-pane'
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
} from './message-actions-sheet'
import { MessageComposer } from './message-composer'
import { chatMessagesQueryKey } from '../../features/chat/device-scope'
import { chatDisplayName, senderDisplayName } from '../../features/chat/display-name'
import { FormattedText } from '../../features/chat/formatted-text'
import { MessageMedia } from '../../features/chat/message-media'
import { ChatControls } from '../../features/chat/chat-controls'
import { useScheduleDraft } from '../../features/send/use-schedule-draft'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { isMessageOrChatEvent, onWsEvent } from '../../lib/events'
import { isZeroTime } from '../../lib/format'
import { connectionPlaceholder, trackedQueryFn } from '../../lib/private-query'
import { useConnection } from '../../stores/connection'

const MESSAGE_PAGE_SIZE = 30
const HISTORY_POLL_MS = 3_000
const HISTORY_POLL_WINDOW_MS = 30_000

const AVATAR_PALETTE = [
  { bg: '#81c784', color: '#0a3312' },
  { bg: '#ce93d8', color: '#2d0b36' },
  { bg: '#ffb74d', color: '#3d2200' },
  { bg: '#ff8a65', color: '#3b1005' },
  { bg: '#ffd54f', color: '#3b2c00' },
  { bg: '#e57373', color: '#3b0a0a' },
]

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

function senderAvatarPaletteFor(seed: string) {
  return AVATAR_PALETTE[hashSeed(seed) % AVATAR_PALETTE.length]
}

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
  const initial = label.trim().slice(0, 1).toUpperCase() || '👤'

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

  const palette = senderAvatarPaletteFor(seed)
  const avatarUrl = avatarQuery.data?.url

  return (
    <View style={[styles.senderAvatar, { backgroundColor: palette.bg }]}>
      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.senderAvatarImage} resizeMode="cover" />
      ) : (
        <Text style={[styles.senderAvatarText, { color: palette.color }]}>{initial}</Text>
      )}
    </View>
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
    <View
      style={[
        styles.msgRow,
        message.is_from_me ? styles.msgRowOutgoing : styles.msgRowIncoming,
        showGroupMemberMeta && styles.msgRowGroupMeta,
      ]}
    >
      {showGroupMemberMeta ? (
        <SenderAvatar
          senderJid={message.sender_jid}
          label={senderLabel}
          deviceId={deviceId}
        />
      ) : null}

      <View
        style={[
          styles.bubble,
          message.is_from_me ? styles.bubbleOutgoing : styles.bubbleIncoming,
        ]}
      >
        <View style={styles.bubbleHeaderRow}>
          <View style={styles.bubbleSenderWrap}>
            {!message.is_from_me && isGroup ? (
              <Text style={[styles.senderNameText, { color: nameColor }]} numberOfLines={1}>
                {senderLabel}
              </Text>
            ) : null}
          </View>

          {patch?.starred && !isDeleted ? (
            <Text style={styles.starGlyph}>★</Text>
          ) : null}

          {message.id ? (
            <MessageBubbleDropdown
              messageId={message.id}
              isDeleted={isDeleted}
              onQuickReact={onQuickReact}
              onSelectAction={onSelectAction}
            />
          ) : null}
        </View>

        {!isDeleted && quoted !== undefined ? (
          <View style={styles.quotedBox}>
            {quoted ? (
              <>
                <Text
                  style={[
                    styles.quotedAuthor,
                    {
                      color: quoted.is_from_me
                        ? '#d1d7db'
                        : senderColorFor(quoted.sender_jid || formatSenderLabel(quoted)),
                    },
                  ]}
                  numberOfLines={1}
                >
                  {quoted.is_from_me ? 'You' : formatSenderLabel(quoted)}
                </Text>
                <Text style={styles.quotedBody} numberOfLines={2}>
                  {quoted.content || quoted.media_type || 'Message'}
                </Text>
              </>
            ) : (
              <Text style={styles.quotedFallback}>Reply to an earlier message</Text>
            )}
          </View>
        ) : null}

        {isDeleted ? (
          <Text style={styles.deletedText}>This message was deleted</Text>
        ) : isEditing ? (
          <BubbleEditForm
            initialText={currentText}
            onSave={(newText) => onSaveEdit(message.id, newText)}
            onCancel={onCancelEdit}
          />
        ) : (
          <View style={styles.bodyStack}>
            {currentText ? (
              <View style={styles.textWithEditedRow}>
                <FormattedText text={currentText} />
                {patch?.editedText !== undefined ? (
                  <Text style={styles.editedTag}>(edited)</Text>
                ) : null}
              </View>
            ) : null}
            {hasMedia ? <MessageMedia message={message} deviceId={deviceId} /> : null}
          </View>
        )}

        {!isDeleted && allEmojis.length > 0 ? (
          <View style={styles.reactionsPill}>
            {allEmojis.map((emoji) => (
              <Text key={emoji} style={styles.reactionEmoji}>
                {emoji}
              </Text>
            ))}
          </View>
        ) : null}

        {timeLabel ? (
          <Text style={styles.bubbleTime}>{timeLabel}</Text>
        ) : null}
      </View>
    </View>
  )
}

export function ConnectedMessageView({ chat, deviceId }: { chat: ChatInfo; deviceId: string }) {
  const queryClient = useQueryClient()
  const connectionId = useConnection((state) => state.connectionId)
  const listRef = useRef<FlatList<MessageInfo>>(null)
  const messageInputRef = useRef<ComponentRef<typeof TextInput>>(null)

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

  useEffect(() => {
    if (messages.length === 0) return
    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: false })
    }, 50)
    return () => clearTimeout(timer)
  }, [chat.jid, messages.length])

  const sendMutation = useActionMutation(
    (message: string) => sendText({ phone: chat.jid, message, ...scheduleDraft }),
    {
      successMessage: (r) => (r.schedule_id ? r.status : 'Message sent'),
      onSuccess: () => {
        setDraft('')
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
    <View style={styles.screenRoot}>
      <View style={styles.headerBar}>
        <View style={styles.headerUser}>
          <ChatAvatar chat={resolvedChat} deviceId={deviceId} size={34} />
          <Text style={styles.headerTitle} numberOfLines={1}>
            {displayTitle}
          </Text>
        </View>

        <View style={styles.headerActions}>
          {offset > 0 ? (
            <TouchableOpacity
              style={styles.miniBtn}
              onPress={() => setOffset((prev) => Math.max(0, prev - MESSAGE_PAGE_SIZE))}
              activeOpacity={0.75}
            >
              <Text style={styles.miniBtnText}>Newer</Text>
            </TouchableOpacity>
          ) : null}

          {offset + MESSAGE_PAGE_SIZE < total ? (
            <TouchableOpacity
              style={styles.miniBtn}
              onPress={() => setOffset((prev) => prev + MESSAGE_PAGE_SIZE)}
              activeOpacity={0.75}
            >
              <Text style={styles.miniBtnText}>Older</Text>
            </TouchableOpacity>
          ) : null}

          {total > 0 && offset + MESSAGE_PAGE_SIZE >= total ? (
            <TouchableOpacity
              style={styles.miniBtn}
              disabled={historyMutation.isPending}
              onPress={() => historyMutation.mutate(undefined)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Fetch older from phone"
            >
              <Text style={styles.miniBtnText}>🕒</Text>
            </TouchableOpacity>
          ) : null}

          <ChatControls chat={resolvedChat} />
        </View>
      </View>

      <View style={styles.bodyCard}>
        {query.isLoading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="small" color="#25d366" />
          </View>
        ) : messages.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>No messages stored for this chat yet.</Text>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item, idx) => item.id || `${item.timestamp}-${idx}`}
            style={styles.listView}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item: message, index }) => {
              const showDateSeparator =
                index === 0 || dayKey(message.timestamp) !== dayKey(messages[index - 1].timestamp)
              const dateLabel = formatWhatsAppDateDivider(message.timestamp)

              return (
                <View style={styles.itemGroup}>
                  {showDateSeparator && dateLabel ? (
                    <View style={styles.dateDividerPill}>
                      <Text style={styles.dateDividerText}>{dateLabel}</Text>
                    </View>
                  ) : null}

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
                </View>
              )
            }}
          />
        )}

        <MessageComposer
          draft={draft}
          onDraftChange={setDraft}
          onSendMessage={(trimmed) => sendMutation.mutate(trimmed)}
          isSending={sendMutation.isPending}
          scheduleDraft={scheduleDraft}
          onPatchSchedule={patchSchedule}
          inputRef={messageInputRef}
        />
      </View>

      {actionModals}
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  headerUser: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  headerTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '600',
    color: '#e9edef',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniBtn: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  miniBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#e9edef',
  },
  bodyCard: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  centerLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyText: {
    fontSize: 14,
    color: '#8696a0',
    textAlign: 'center',
  },
  listView: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  itemGroup: {
    gap: 6,
  },
  dateDividerPill: {
    alignSelf: 'center',
    borderRadius: 8,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginVertical: 2,
  },
  dateDividerText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#8696a0',
  },
  msgRow: {
    flexDirection: 'row',
    width: '100%',
  },
  msgRowOutgoing: {
    justifyContent: 'flex-end',
  },
  msgRowIncoming: {
    justifyContent: 'flex-start',
  },
  msgRowGroupMeta: {
    alignItems: 'flex-start',
    gap: 8,
  },
  senderAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginTop: 2,
  },
  senderAvatarImage: {
    width: '100%',
    height: '100%',
  },
  senderAvatarText: {
    fontSize: 12,
    fontWeight: '700',
  },
  bubble: {
    maxWidth: '82%',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 6,
    gap: 4,
  },
  bubbleOutgoing: {
    backgroundColor: '#005c4b',
    borderTopRightRadius: 4,
  },
  bubbleIncoming: {
    backgroundColor: '#202c33',
    borderTopLeftRadius: 4,
  },
  bubbleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  bubbleSenderWrap: {
    flex: 1,
    minWidth: 0,
  },
  senderNameText: {
    fontSize: 12,
    fontWeight: '600',
  },
  starGlyph: {
    fontSize: 14,
    color: '#25d366',
  },
  quotedBox: {
    borderLeftWidth: 3,
    borderLeftColor: '#25d366',
    backgroundColor: 'rgba(11, 20, 26, 0.35)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 2,
  },
  quotedAuthor: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  quotedBody: {
    fontSize: 12.5,
    color: '#d1d7db',
  },
  quotedFallback: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#8696a0',
  },
  deletedText: {
    fontSize: DELETED_MESSAGE_TEXT,
    fontStyle: 'italic',
    color: '#8696a0',
  },
  bodyStack: {
    gap: 4,
  },
  textWithEditedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: 6,
  },
  editedTag: {
    fontSize: 11.5,
    fontStyle: 'italic',
    color: '#8696a0',
  },
  reactionsPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 2,
  },
  reactionEmoji: {
    fontSize: 13.5,
  },
  bubbleTime: {
    alignSelf: 'flex-end',
    fontSize: 10.5,
    color: 'rgba(233, 237, 239, 0.72)',
    marginTop: 2,
  },
})
