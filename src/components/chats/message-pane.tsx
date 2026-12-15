import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Star, User } from 'lucide-react-native'
import {
  getChatMessages,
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
  isSameChatJid,
} from './chat-list-pane'
import {
  BubbleEditForm,
  DELETED_MESSAGE_TEXT,
  extractDeletedMessageIdsFromEvent,
  isServerMessageDeleted,
  MessageBubbleDropdown,
  RightPaneMessagePopup,
  useMessageActions,
  type ActiveMessagePopupState,
  type LocalMessagePatch,
  type PanePopupBounds,
} from './message-actions-sheet'
import { MessageComposer, type ComposerReplyTarget } from './message-composer'
import { chatMessagesQueryKey } from '../../features/chat/device-scope'
import { chatDisplayName, senderDisplayName } from '../../features/chat/display-name'
import { FormattedText } from '../../features/chat/formatted-text'
import { MessageMedia } from '../../features/chat/message-media'
import { ChatControls } from '../../features/chat/chat-controls'
import { useScheduleDraft } from '../../features/send/use-schedule-draft'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useNetInfoOnline } from '../../hooks/use-net-info-online'
import {
  classifyWsEvent,
  extractEventFields,
  onWsEvent,
  type WsEvent,
} from '../../lib/events'
import { isZeroTime } from '../../lib/format'
import { connectionPlaceholder, trackedQueryFn } from '../../lib/private-query'
import { useConnection } from '../../stores/connection'

const MESSAGE_PAGE_SIZE = 30

type ChatMessagesQueryData = Awaited<ReturnType<typeof getChatMessages>>

interface PendingLocalReply {
  repliedId: string
  content: string
  sentAt: number
}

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

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function pickFirstString(records: Array<Record<string, unknown>>, keys: string[]): string {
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

function pickFirstBoolean(records: Array<Record<string, unknown>>, keys: string[]): boolean {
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

function isGroupAdminFromChat(chat?: ChatInfo | null): boolean {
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

function normalizeWsTimestamp(rawTs: number | null): string {
  if (!rawTs || !Number.isFinite(rawTs)) return new Date().toISOString()
  const ms = rawTs < 1_000_000_000_000 ? rawTs * 1000 : rawTs
  const date = new Date(ms)
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString()
}

function extractIncomingMessageFromEvent(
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

function upsertMessageIntoCache(
  old: ChatMessagesQueryData | undefined,
  incoming: MessageInfo,
): ChatMessagesQueryData | undefined {
  if (!old) {
    return {
      data: [incoming],
    } as ChatMessagesQueryData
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

function sortMessagesChronologically(messages: MessageInfo[]): MessageInfo[] {
  return [...messages].sort((left, right) => {
    const timeDiff = new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime()
    if (!Number.isNaN(timeDiff) && timeDiff !== 0) return timeDiff
    return String(left.id || '').localeCompare(String(right.id || ''))
  })
}

function dayKey(timestamp: string): string {
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function repliedToId(message: MessageInfo, localMap?: Record<string, string>): string | undefined {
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

function AnimatedBubbleEntrance({
  animateKey,
  children,
}: {
  animateKey: string
  children: React.ReactNode
}) {
  const translateY = useRef(new Animated.Value(18)).current
  const opacity = useRef(new Animated.Value(0)).current

  useEffect(() => {
    translateY.setValue(18)
    opacity.setValue(0)
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: 210,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start()
  }, [animateKey, opacity, translateY])

  return (
    <Animated.View
      style={{
        opacity,
        transform: [{ translateY }],
      }}
    >
      {children}
    </Animated.View>
  )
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
  const networkOnline = useNetInfoOnline()
  const seed = senderJid || label
  const initial = label.trim().slice(0, 1).toUpperCase()

  const avatarQuery = useQuery({
    queryKey: ['group-sender-avatar', deviceId, senderJid, connectionId],
    queryFn: trackedQueryFn(connectionId, () =>
      getUserAvatar({ phone: senderJid }, deviceId),
    ),
    enabled: connectionId !== null && Boolean(senderJid) && networkOnline,
    networkMode: 'offlineFirst',
    retry: false,
    staleTime: 5 * 60_000,
    gcTime: 24 * 60 * 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getUserAvatar>>>(connectionId),
  })

  const palette = senderAvatarPaletteFor(seed)
  const avatarUrl = avatarQuery.data?.url

  return (
    <View style={[styles.senderAvatar, { backgroundColor: palette.bg }]}>
      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.senderAvatarImage} resizeMode="cover" />
      ) : initial ? (
        <Text maxFontSizeMultiplier={1.15} style={[styles.senderAvatarText, { color: palette.color }]}>
          {initial}
        </Text>
      ) : (
        <User size={14} color={palette.color} strokeWidth={2.2} />
      )}
    </View>
  )
}

function MessageBubble({
  message,
  quoted,
  deviceId,
  isGroup,
  isGroupAdmin,
  patch,
  isEditing,
  paneRef,
  onSaveEdit,
  onCancelEdit,
  onOpenPopup,
  onJumpToQuoted,
}: {
  message: MessageInfo
  quoted?: MessageInfo | null
  deviceId: string
  isGroup: boolean
  isGroupAdmin: boolean
  patch?: LocalMessagePatch
  isEditing: boolean
  paneRef: React.RefObject<ComponentRef<typeof View> | null>
  onSaveEdit: (messageId: string, newText: string) => void
  onCancelEdit: () => void
  onOpenPopup: (state: ActiveMessagePopupState) => void
  onJumpToQuoted?: (targetId: string) => void
}) {
  const isDeleted =
    Boolean(patch?.deleted) ||
    Boolean(patch?.deletedForMe) ||
    Boolean(patch?.deletedForAll) ||
    isServerMessageDeleted(message)
  const canDeleteForAll = isGroup
    ? Boolean(message.is_from_me) || isGroupAdmin
    : Boolean(message.is_from_me)
  const hasMedia = !isDeleted && Boolean(message.media_type && message.media_type !== '')
  const showGroupMemberMeta = isGroup && !message.is_from_me
  const senderLabel = formatSenderLabel(message)
  const senderSeed = message.sender_jid || senderLabel
  const nameColor = senderColorFor(senderSeed)
  const timeLabel = formatBubbleTime(message.timestamp)

  const currentText = patch?.editedText !== undefined ? patch.editedText : message.content || ''
  const serverEmojis = (message.reactions ?? []).map((r) => r.emoji).filter(Boolean)
  const allEmojis = patch?.emojis !== undefined ? patch.emojis : serverEmojis
  const hasReactions = !isDeleted && allEmojis.length > 0

  const isLongText =
    currentText.length >= 65 ||
    currentText.includes('\n') ||
    hasMedia ||
    isEditing

  const dynamicMaxWidth = showGroupMemberMeta
    ? isLongText
      ? '90%'
      : '82%'
    : isLongText
      ? '94%'
      : '86%'

  const hasSenderName = !message.is_from_me && isGroup

  const quotedAccentColor = quoted
    ? quoted.is_from_me
      ? '#25d366'
      : senderColorFor(quoted.sender_jid || formatSenderLabel(quoted))
    : '#25d366'

  return (
    <View
      style={[
        styles.msgRow,
        message.is_from_me ? styles.msgRowOutgoing : styles.msgRowIncoming,
        showGroupMemberMeta && styles.msgRowGroupMeta,
        hasReactions && styles.msgRowWithReaction,
      ]}
    >
      {showGroupMemberMeta ? (
        <SenderAvatar
          senderJid={message.sender_jid}
          label={senderLabel}
          deviceId={deviceId}
        />
      ) : null}

      <View style={[styles.bubbleOuterWrap, { maxWidth: dynamicMaxWidth }]}>
        <View
          style={[
            styles.bubble,
            message.is_from_me ? styles.bubbleOutgoing : styles.bubbleIncoming,
          ]}
        >
          <View
            style={[
              styles.bubbleHeaderRow,
              hasSenderName ? styles.bubbleHeaderRowFull : styles.bubbleHeaderRowCompact,
            ]}
          >
            {hasSenderName ? (
              <View style={styles.bubbleSenderWrap}>
                <Text
                  maxFontSizeMultiplier={1.15}
                  style={[styles.senderNameText, { color: nameColor }]}
                  numberOfLines={1}
                >
                  {senderLabel}
                </Text>
              </View>
            ) : null}

            {patch?.starred && !isDeleted ? (
              <Star size={14} color="#25d366" fill="#25d366" strokeWidth={2} />
            ) : null}

            {message.id ? (
              <MessageBubbleDropdown
                messageId={message.id}
                isDeleted={isDeleted}
                canDeleteForAll={canDeleteForAll}
                paneRef={paneRef}
                onOpenPopup={onOpenPopup}
              />
            ) : null}
          </View>

          {!isDeleted && quoted !== undefined ? (
            <TouchableOpacity
              activeOpacity={quoted?.id ? 0.75 : 1}
              disabled={!quoted?.id}
              onPress={() => {
                if (quoted?.id) onJumpToQuoted?.(quoted.id)
              }}
              style={[
                styles.quotedBox,
                message.is_from_me ? styles.quotedBoxOutgoing : styles.quotedBoxIncoming,
                { borderLeftColor: quotedAccentColor },
              ]}
            >
              {quoted ? (
                <>
                  <Text
                    maxFontSizeMultiplier={1.15}
                    style={[styles.quotedAuthor, { color: quotedAccentColor }]}
                    numberOfLines={1}
                  >
                    {quoted.is_from_me ? 'You' : formatSenderLabel(quoted)}
                  </Text>
                  <Text maxFontSizeMultiplier={1.15} style={styles.quotedBody} numberOfLines={2}>
                    {quoted.content || quoted.media_type || 'Message'}
                  </Text>
                </>
              ) : (
                <Text maxFontSizeMultiplier={1.15} style={styles.quotedFallback}>
                  Reply to an earlier message
                </Text>
              )}
            </TouchableOpacity>
          ) : null}

          {isDeleted ? (
            <Text maxFontSizeMultiplier={1.15} style={styles.deletedText}>
              This message was deleted
            </Text>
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
                    <Text maxFontSizeMultiplier={1.15} style={styles.editedTag}>
                      (edited)
                    </Text>
                  ) : null}
                </View>
              ) : null}
              {hasMedia ? <MessageMedia message={message} deviceId={deviceId} /> : null}
            </View>
          )}

          {timeLabel ? (
            <Text maxFontSizeMultiplier={1.15} style={styles.bubbleTime}>
              {timeLabel}
            </Text>
          ) : null}
        </View>

        {hasReactions ? (
          <View
            style={[
              styles.reactionsPill,
              message.is_from_me ? styles.reactionsPillOutgoing : styles.reactionsPillIncoming,
            ]}
          >
            {allEmojis.map((emoji) => (
              <Text maxFontSizeMultiplier={1.15} key={emoji} style={styles.reactionEmoji}>
                {emoji}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  )
}

export function ConnectedMessageView({
  chat,
  deviceId,
  onOpenActiveChats,
  hideHeaderBar = false,
}: {
  chat: ChatInfo
  deviceId: string
  onOpenActiveChats?: () => void
  hideHeaderBar?: boolean
}) {
  const queryClient = useQueryClient()
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const listRef = useRef<FlatList<MessageInfo>>(null)
  const messageInputRef = useRef<ComponentRef<typeof TextInput>>(null)
  const paneBodyRef = useRef<ComponentRef<typeof View>>(null)
  const seenMessageIdsRef = useRef<Set<string>>(new Set())
  const knownMessagesRef = useRef>(new Map())
  const needsInitialBottomSnapRef = useRef<boolean>(true)
  const isNearBottomRef = useRef<boolean>(true)
  const [newlyArrivedIds, setNewlyArrivedIds] = useState<Set<string>>(() => new Set())
  const [localReplyByMsgId, setLocalReplyByMsgId] = useState<Record<string, string>>({})
  const pendingRepliesRef = useRef<PendingLocalReply[]>([])

  const [search] = useState('')
  const [mediaOnly] = useState(false)
  const [draft, setDraft] = useState('')
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null)
  const [patches, setPatches] = useState<Record<string, LocalMessagePatch>>({})
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null)
  const [activePopup, setActivePopup] = useState<ActiveMessagePopupState | null>(null)
  const [paneBounds, setPaneBounds] = useState<PanePopupBounds>({
    width: 320,
    height: 500,
    composerHeight: 64,
  })
  const { draft: scheduleDraft, patch: patchSchedule, reset: resetSchedule } = useScheduleDraft()

  const handleReplyMessage = useCallback((messageId: string) => {
    setReplyTargetId(messageId)
    requestAnimationFrame(() => {
      messageInputRef.current?.focus()
    })
  }, [])

  const { handleQuickReact, handleSaveEdit, handleSelectAction, actionModals } =
    useMessageActions({
      chatJid: chat.jid,
      deviceId,
      patches,
      setPatches,
      setEditingMessageId,
      onReplyMessage: handleReplyMessage,
    })

  const filters = useMemo(() => ({ search, mediaOnly, offset: 0 }), [search, mediaOnly])
  const queryKey = useMemo(
    () => chatMessagesQueryKey(deviceId, chat.jid, filters, connectionId),
    [deviceId, chat.jid, filters, connectionId],
  )

  const query = useQuery({
    queryKey,
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(
        chat.jid,
        {
          search: search || undefined,
          media_only: mediaOnly || undefined,
          limit: MESSAGE_PAGE_SIZE,
          offset: 0,
        },
        deviceId,
      ),
    ),
    enabled: connectionId !== null,
    networkMode: 'offlineFirst',
    refetchOnWindowFocus: networkOnline,
    refetchOnReconnect: true,
    staleTime: 5_000,
    gcTime: 24 * 60 * 60_000,
    placeholderData:
      connectionPlaceholder<ChatMessagesQueryData>(connectionId),
  })

  const scrollToLatestBottom = useCallback((animated: boolean) => {
    const runScroll = () => {
      listRef.current?.scrollToEnd({ animated })
    }
    requestAnimationFrame(() => {
      runScroll()
      setTimeout(runScroll, 50)
      setTimeout(runScroll, 180)
    })
  }, [])

  const handleListScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent
    const distanceFromBottom =
      contentSize.height - (contentOffset.y + layoutMeasurement.height)
    isNearBottomRef.current = distanceFromBottom <= 140
  }, [])

  const handleListContentSizeChange = useCallback(() => {
    if (needsInitialBottomSnapRef.current) {
      scrollToLatestBottom(false)
      return
    }
    if (isNearBottomRef.current) {
      listRef.current?.scrollToEnd({ animated: true })
    }
  }, [scrollToLatestBottom])

  useEffect(() => {
    seenMessageIdsRef.current = new Set()
    knownMessagesRef.current = new Map<string, MessageInfo>()
    needsInitialBottomSnapRef.current = true
    isNearBottomRef.current = true
    setNewlyArrivedIds(new Set())
    setActivePopup(null)
    setReplyTargetId(null)
    setLocalReplyByMsgId({})
    pendingRepliesRef.current = []
  }, [chat.jid])

  const matchPendingReplyForMessage = useCallback(
    (msg: MessageInfo): string | undefined => {
      if (!msg.is_from_me || !msg.id) return undefined
      if (localReplyByMsgId[msg.id]) return localReplyByMsgId[msg.id]

      const now = Date.now()
      pendingRepliesRef.current = pendingRepliesRef.current.filter(
        (entry) => now - entry.sentAt < 120_000,
      )
      if (pendingRepliesRef.current.length === 0) return undefined

      const normalizedContent = (msg.content || '').trim()
      const matchIdx = pendingRepliesRef.current.findIndex(
        (entry) => entry.content === normalizedContent,
      )
      if (matchIdx < 0) return undefined

      const [matched] = pendingRepliesRef.current.splice(matchIdx, 1)
      return matched?.repliedId
    },
    [localReplyByMsgId],
  )

  useEffect(() => {
    return onWsEvent((event) => {
      const deletedIds = extractDeletedMessageIdsFromEvent(event)
      if (deletedIds.length > 0) {
        setPatches((prev) => {
          const next = { ...prev }
          for (const id of deletedIds) {
            next[id] = { ...(next[id] ?? {}), deletedForAll: true }
          }
          return next
        })
      }

      const incomingMessage = extractIncomingMessageFromEvent(event, chat.jid)
      if (incomingMessage) {
        if (incomingMessage.id) {
          knownMessagesRef.current.set(incomingMessage.id, incomingMessage)
          setNewlyArrivedIds((prev) => {
            const next = new Set(prev)
            next.add(incomingMessage.id)
            return next
          })

          const matchedReplyId = matchPendingReplyForMessage(incomingMessage)
          if (matchedReplyId) {
            incomingMessage.context_metadata = JSON.stringify({
              replied_to_id: matchedReplyId,
            })
            setLocalReplyByMsgId((prev) =>
              prev[incomingMessage.id] === matchedReplyId
                ? prev
                : { ...prev, [incomingMessage.id]: matchedReplyId },
            )
          }
        }
        queryClient.setQueryData<ChatMessagesQueryData | undefined>(queryKey, (old) =>
          upsertMessageIntoCache(old, incomingMessage),
        )
      }

      const category = classifyWsEvent(String(event.code || ''))
      if (
        category === 'message' ||
        category === 'chat' ||
        category === 'edit' ||
        category === 'delete'
      ) {
        void queryClient.invalidateQueries({
          queryKey: ['chat-messages', deviceId, chat.jid],
        })
        void queryClient.invalidateQueries({
          queryKey: ['chat-list', deviceId],
        })
      }
    })
  }, [chat.jid, deviceId, matchPendingReplyForMessage, queryClient, queryKey])

  const rawMessages = useMemo(() => {
    const base = query.data?.data ?? []
    for (const msg of base) {
      if (msg.id) {
        knownMessagesRef.current.set(msg.id, msg)
      }
    }

    const presentIds = new Set(base.map((m) => m.id).filter(Boolean))
    const merged: MessageInfo[] = [...base]

    for (const [id, p] of Object.entries(patches)) {
      if (p?.deletedForAll && !presentIds.has(id)) {
        const saved = knownMessagesRef.current.get(id)
        if (saved) {
          merged.push({
            ...saved,
            content: 'This message was deleted',
            media_type: '',
          })
        }
      }
    }

    return sortMessagesChronologically(merged)
  }, [patches, query.data?.data])

  useEffect(() => {
    if (rawMessages.length === 0 || pendingRepliesRef.current.length === 0) return

    const updates: Record<string, string> = {}
    for (const msg of rawMessages) {
      if (!msg.is_from_me || !msg.id) continue
      if (repliedToId(msg, localReplyByMsgId)) continue
      const matchedReplyId = matchPendingReplyForMessage(msg)
      if (matchedReplyId) {
        updates[msg.id] = matchedReplyId
      }
    }

    if (Object.keys(updates).length > 0) {
      setLocalReplyByMsgId((prev) => ({ ...prev, ...updates }))
    }
  }, [localReplyByMsgId, matchPendingReplyForMessage, rawMessages])

  const messages = useMemo(() => {
    return rawMessages
      .filter((msg) => !patches[msg.id]?.deleted && !patches[msg.id]?.deletedForMe)
      .map((msg) => {
        const localTarget = msg.id ? localReplyByMsgId[msg.id] : undefined
        if (!localTarget || msg.context_metadata) return msg
        return {
          ...msg,
          context_metadata: JSON.stringify({ replied_to_id: localTarget }),
        }
      })
  }, [localReplyByMsgId, patches, rawMessages])

  const messagesById = useMemo(
    () => new Map(messages.map((message) => [message.id, message])),
    [messages],
  )
  const responseChat = query.data?.chat_info
  const resolvedChat = responseChat?.jid === chat.jid ? responseChat : chat
  const displayTitle = chatDisplayName(resolvedChat)
  const isGroup = isGroupJid(resolvedChat.jid)
  const isGroupAdmin = useMemo(
    () => isGroup && (isGroupAdminFromChat(resolvedChat) || isGroupAdminFromChat(chat)),
    [chat, isGroup, resolvedChat],
  )

  const composerReplyTarget = useMemo<ComposerReplyTarget | null>(() => {
    if (!replyTargetId) return null
    const sourceMsg = messagesById.get(replyTargetId)
    if (!sourceMsg) return null
    const authorLabel = sourceMsg.is_from_me ? 'You' : formatSenderLabel(sourceMsg)
    const previewText =
      patches[sourceMsg.id]?.editedText ??
      (sourceMsg.content || sourceMsg.media_type || 'Message')
    const accentColor = sourceMsg.is_from_me
      ? '#25d366'
      : senderColorFor(sourceMsg.sender_jid || authorLabel)

    return {
      id: sourceMsg.id,
      authorLabel,
      previewText,
      accentColor,
    }
  }, [messagesById, patches, replyTargetId])

  const handleJumpToQuoted = useCallback(
    (targetId: string) => {
      const targetIndex = messages.findIndex((item) => item.id === targetId)
      if (targetIndex < 0) return
      try {
        listRef.current?.scrollToIndex({
          index: targetIndex,
          animated: true,
          viewPosition: 0.4,
        })
      } catch {
        // Ignore out-of-range scroll before layout measurement
      }
    },
    [messages],
  )

  useEffect(() => {
    if (messages.length === 0) return

    const lastMsg = messages[messages.length - 1]
    const hadNoSeenBefore = seenMessageIdsRef.current.size === 0
    const isNewTailMessage = lastMsg?.id ? !seenMessageIdsRef.current.has(lastMsg.id) : true

    for (const msg of messages) {
      if (msg.id) seenMessageIdsRef.current.add(msg.id)
    }

    if (needsInitialBottomSnapRef.current || hadNoSeenBefore) {
      needsInitialBottomSnapRef.current = false
      isNearBottomRef.current = true
      scrollToLatestBottom(false)
      return
    }

    if (isNewTailMessage && (isNearBottomRef.current || lastMsg?.is_from_me)) {
      isNearBottomRef.current = true
      scrollToLatestBottom(true)
    }
  }, [chat.jid, messages, scrollToLatestBottom])

  const sendMutation = useActionMutation(
    ({ message, repliedId }: { message: string; repliedId?: string }) =>
      sendText({
        phone: chat.jid,
        message,
        ...scheduleDraft,
        ...(repliedId ? { reply_message_id: repliedId } : {}),
      }),
    {
      successMessage: (r) => (r.schedule_id ? r.status : 'Message sent'),
      onSuccess: (response, variables) => {
        const { message: sentMessage, repliedId } = variables
        if (!response?.schedule_id) {
          const returnedId =
            response?.message_id ||
            (response as { id?: string } | undefined)?.id
          const optimisticId =
            returnedId ||
            `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

          if (repliedId) {
            setLocalReplyByMsgId((prev) => ({
              ...prev,
              [optimisticId]: repliedId,
              ...(returnedId ? { [returnedId]: repliedId } : {}),
            }))
            pendingRepliesRef.current.push({
              repliedId,
              content: sentMessage.trim(),
              sentAt: Date.now(),
            })
          }

          const optimisticMsg: MessageInfo = {
            id: optimisticId,
            chat_jid: chat.jid,
            sender_jid: 'me',
            content: sentMessage,
            timestamp: new Date().toISOString(),
            is_from_me: true,
            media_type: '',
            filename: '',
            url: '',
            file_length: 0,
            ...(repliedId
              ? { context_metadata: JSON.stringify({ replied_to_id: repliedId }) }
              : {}),
          }

          knownMessagesRef.current.set(optimisticId, optimisticMsg)
          seenMessageIdsRef.current.add(optimisticId)
          setNewlyArrivedIds((prev) => {
            const next = new Set(prev)
            next.add(optimisticId)
            return next
          })
          queryClient.setQueryData<ChatMessagesQueryData | undefined>(queryKey, (old) =>
            upsertMessageIntoCache(old, optimisticMsg),
          )
        }
        needsInitialBottomSnapRef.current = false
        isNearBottomRef.current = true
        scrollToLatestBottom(true)
        setDraft('')
        setReplyTargetId(null)
        resetSchedule()
        void queryClient.invalidateQueries({
          queryKey: ['chat-messages', deviceId, chat.jid],
        })
      },
    },
  )

  const replyTarget = (message: MessageInfo) => {
    const id = repliedToId(message, localReplyByMsgId)
    return id === undefined ? undefined : (messagesById.get(id) ?? null)
  }

  return (
    <View style={styles.screenRoot}>
      {!hideHeaderBar ? (
        <View style={styles.headerBar}>
          <TouchableOpacity
            style={styles.headerUser}
            onPress={() => onOpenActiveChats?.()}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Go to active chats"
          >
            <ChatAvatar chat={resolvedChat} deviceId={deviceId} size={34} />
            <Text maxFontSizeMultiplier={1.15} style={styles.headerTitle} numberOfLines={1}>
              {displayTitle}
            </Text>
          </TouchableOpacity>

          <View style={styles.headerActions}>
            <ChatControls chat={resolvedChat} />
          </View>
        </View>
      ) : null}

      <View
        ref={paneBodyRef}
        collapsable={false}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout
          if (width > 0 && height > 0) {
            setPaneBounds((prev) =>
              prev.width === width && prev.height === height
                ? prev
                : { ...prev, width, height },
            )
          }
        }}
        style={styles.bodyCard}
      >
        {query.isLoading && !query.data ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="small" color="#25d366" />
          </View>
        ) : messages.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text maxFontSizeMultiplier={1.15} style={styles.emptyText}>
              No messages stored for this chat yet.
            </Text>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item, idx) => item.id || `${item.timestamp}-${idx}`}
            style={styles.listView}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            onScroll={handleListScroll}
            scrollEventThrottle={16}
            onContentSizeChange={handleListContentSizeChange}
            onScrollToIndexFailed={() => {}}
            onLayout={() => {
              if (needsInitialBottomSnapRef.current && messages.length > 0) {
                scrollToLatestBottom(false)
              }
            }}
            renderItem={({ item: message, index }) => {
              const showDateSeparator =
                index === 0 || dayKey(message.timestamp) !== dayKey(messages[index - 1].timestamp)
              const dateLabel = formatWhatsAppDateDivider(message.timestamp)
              const isTailMessage = index === messages.length - 1
              const shouldAnimate =
                isTailMessage && Boolean(message.id) && newlyArrivedIds.has(message.id)

              const bubbleNode = (
                <MessageBubble
                  message={message}
                  quoted={replyTarget(message)}
                  deviceId={deviceId}
                  isGroup={isGroup}
                  isGroupAdmin={isGroupAdmin}
                  patch={patches[message.id]}
                  isEditing={editingMessageId === message.id}
                  paneRef={paneBodyRef}
                  onSaveEdit={handleSaveEdit}
                  onCancelEdit={() => setEditingMessageId(null)}
                  onOpenPopup={setActivePopup}
                  onJumpToQuoted={handleJumpToQuoted}
                />
              )

              return (
                <View style={styles.itemGroup}>
                  {showDateSeparator && dateLabel ? (
                    <View style={styles.dateDividerPill}>
                      <Text maxFontSizeMultiplier={1.15} style={styles.dateDividerText}>
                        {dateLabel}
                      </Text>
                    </View>
                  ) : null}

                  {shouldAnimate ? (
                    <AnimatedBubbleEntrance animateKey={`${message.id}-${message.timestamp}`}>
                      {bubbleNode}
                    </AnimatedBubbleEntrance>
                  ) : (
                    bubbleNode
                  )}
                </View>
              )
            }}
          />
        )}

        <View
          style={styles.composeOverlay}
          onLayout={(e) => {
            const { height } = e.nativeEvent.layout
            if (height > 0) {
              setPaneBounds((prev) =>
                prev.composerHeight === height ? prev : { ...prev, composerHeight: height },
              )
            }
          }}
        >
          <MessageComposer
            draft={draft}
            onDraftChange={setDraft}
            onSendMessage={(trimmed) =>
              sendMutation.mutate({
                message: trimmed,
                repliedId: replyTargetId ?? undefined,
              })
            }
            isSending={sendMutation.isPending}
            scheduleDraft={scheduleDraft}
            onPatchSchedule={patchSchedule}
            replyTarget={composerReplyTarget}
            onCancelReply={() => setReplyTargetId(null)}
            inputRef={messageInputRef}
          />
        </View>

        <RightPaneMessagePopup
          popup={activePopup}
          bounds={paneBounds}
          onClose={() => setActivePopup(null)}
          onQuickReact={handleQuickReact}
          onSelectAction={handleSelectAction}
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
  bodyCard: {
    flex: 1,
    backgroundColor: '#0b141a',
    position: 'relative',
  },
  composeOverlay: {
    backgroundColor: 'transparent',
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
    minHeight: 0,
  },
  listContent: {
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 14,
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
  msgRowWithReaction: {
    marginBottom: 14,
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
  bubbleOuterWrap: {
    position: 'relative',
  },
  bubble: {
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingTop: 7,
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
    gap: 6,
  },
  bubbleHeaderRowFull: {
    justifyContent: 'space-between',
  },
  bubbleHeaderRowCompact: {
    alignSelf: 'flex-end',
  },
  bubbleSenderWrap: {
    flex: 1,
    minWidth: 0,
  },
  senderNameText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  quotedBox: {
    borderLeftWidth: 4,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
    gap: 2,
    marginBottom: 2,
  },
  quotedBoxOutgoing: {
    backgroundColor: 'rgba(11, 20, 26, 0.28)',
  },
  quotedBoxIncoming: {
    backgroundColor: 'rgba(11, 20, 26, 0.42)',
  },
  quotedAuthor: {
    fontSize: 12,
    fontWeight: '700',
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
    position: 'absolute',
    bottom: -14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#0b141a',
    backgroundColor: '#202c33',
    paddingHorizontal: 7,
    paddingVertical: 2,
    elevation: 3,
    zIndex: 4,
  },
  reactionsPillOutgoing: {
    right: 10,
  },
  reactionsPillIncoming: {
    left: 10,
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
