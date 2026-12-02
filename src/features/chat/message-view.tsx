import { useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentRef } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getChatMessages, requestChatHistory, type ChatInfo, type MessageInfo } from '../../api/chat'
import { sendText } from '../../api/send'
import { ChatControls } from './chat-controls'
import { chatMessagesQueryKey } from './device-scope'
import { chatDisplayName, senderDisplayName } from './display-name'
import { FormattedText } from './formatted-text'
import { MessageMedia } from './message-media'
import { ScheduleFields } from '../send/schedule-fields'
import { useScheduleDraft } from '../send/use-schedule-draft'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { formatDate } from '../../lib/format'
import { connectionPlaceholder, trackedQueryFn } from '../../lib/private-query'
import { useConnection } from '../../stores/connection'

const PAGE_SIZE = 30
// The phone answers a history request later, through history sync. Poll for a
// while afterwards so the older messages show up without a reload.
const HISTORY_POLL_MS = 3_000
const HISTORY_POLL_WINDOW_MS = 30_000

function sortMessagesChronologically(messages: MessageInfo[]): MessageInfo[] {
  return [...messages].sort((left, right) => {
    return new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime()
  })
}

function dayKey(timestamp: string): string {
  return new Date(timestamp).toDateString()
}

function repliedToId(message: MessageInfo): string | undefined {
  if (!message.context_metadata) return undefined
  try {
    return (JSON.parse(message.context_metadata) as { replied_to_id?: string }).replied_to_id
  } catch {
    return undefined
  }
}

function MessageBubble({
  message,
  quoted,
  deviceId,
}: {
  message: MessageInfo
  /** The replied-to message; null when it is not on this page, undefined when not a reply. */
  quoted?: MessageInfo | null
  deviceId: string
}) {
  const hasMedia = Boolean(message.media_type && message.media_type !== '')
  const isMine = Boolean(message.is_from_me)

  return (
    <View style={[styles.bubbleRow, isMine ? styles.bubbleRowRight : styles.bubbleRowLeft]}>
      <View style={[styles.bubble, isMine ? styles.bubbleOut : styles.bubbleIn]}>
        {!isMine ? (
          <Text style={styles.senderName} numberOfLines={1} ellipsizeMode="tail">
            {senderDisplayName(message)}
          </Text>
        ) : null}

        {quoted !== undefined ? (
          <View style={styles.quotedBox}>
            {quoted ? (
              <>
                <Text style={styles.quotedAuthor}>
                  {quoted.is_from_me ? 'You' : senderDisplayName(quoted)}
                </Text>
                <Text style={styles.quotedBody} numberOfLines={2} ellipsizeMode="tail">
                  {quoted.content || quoted.media_type || 'Message'}
                </Text>
              </>
            ) : (
              <Text style={styles.quotedPlaceholder}>Reply to an earlier message</Text>
            )}
          </View>
        ) : null}

        {message.content ? (
          <FormattedText text={message.content} textStyle={styles.messageText} />
        ) : null}

        {hasMedia ? <MessageMedia message={message} deviceId={deviceId} /> : null}

        {message.reactions && message.reactions.length > 0 ? (
          <Text style={styles.reactionsText}>
            {message.reactions.map((r) => r.emoji).join(' ')}
          </Text>
        ) : null}

        <Text style={styles.timestampText}>{formatDate(message.timestamp)}</Text>
      </View>
    </View>
  )
}

export function MessageView({ chat, deviceId }: { chat: ChatInfo; deviceId: string }) {
  const queryClient = useQueryClient()
  const connectionId = useConnection((state: { connectionId: string | null }) => state.connectionId)
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const [search, setSearch] = useState('')
  const [mediaOnly, setMediaOnly] = useState(false)
  const [offset, setOffset] = useState(0)
  const [draft, setDraft] = useState('')
  const [historyPollUntil, setHistoryPollUntil] = useState(0)
  const { draft: scheduleDraft, patch: patchSchedule, reset: resetSchedule } = useScheduleDraft()

  const filters = { search, mediaOnly, offset }
  const query = useQuery({
    queryKey: chatMessagesQueryKey(deviceId, chat.jid, filters, connectionId),
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(
        chat.jid,
        {
          search: search || undefined,
          media_only: mediaOnly || undefined,
          limit: PAGE_SIZE,
          offset,
        },
        deviceId,
      ),
    ),
    enabled: connectionId !== null,
    refetchInterval: () => (Date.now() < historyPollUntil ? HISTORY_POLL_MS : false),
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getChatMessages>>>(connectionId),
  })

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

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: false })
  }, [chat.jid, messages])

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

  const replyTarget = (message: MessageInfo) => {
    const id = repliedToId(message)
    return id === undefined ? undefined : (messagesById.get(id) ?? null)
  }

  const historyMutation = useActionMutation(() => requestChatHistory(chat.jid, PAGE_SIZE), {
    successMessage: 'Asked the phone for older messages; they appear once it answers',
    onSuccess: () => setHistoryPollUntil(Date.now() + HISTORY_POLL_WINDOW_MS),
  })

  const trimmedDraft = draft.trim()
  const isSendDisabled = sendMutation.isPending || !trimmedDraft
  const canNewer = offset > 0
  const canOlder = offset + PAGE_SIZE < total
  const canFetchHistory = total > 0 && offset + PAGE_SIZE >= total

  const onSend = () => {
    if (isSendDisabled) return
    sendMutation.mutate(trimmedDraft)
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerMeta}>
          <Text style={styles.headerTitle} numberOfLines={1} ellipsizeMode="tail">
            {chatDisplayName(resolvedChat)}
          </Text>
          <Text style={styles.headerJid} numberOfLines={1} ellipsizeMode="tail">
            {resolvedChat.jid}
          </Text>
        </View>
        <ChatControls chat={resolvedChat} />
      </View>

      <View style={styles.filterBar}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search messages"
          placeholderTextColor="#8696a0"
          value={search}
          onChangeText={(value) => {
            setSearch(value)
            setOffset(0)
          }}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <View style={styles.switchRow}>
          <Switch
            value={mediaOnly}
            onValueChange={(value) => {
              setMediaOnly(value)
              setOffset(0)
            }}
            trackColor={{ false: '#2a3942', true: '#128c7e' }}
            thumbColor={mediaOnly ? '#25d366' : '#8696a0'}
          />
          <Text style={styles.switchLabel}>Media only</Text>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.messageList}
        contentContainerStyle={styles.messageListContent}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
      >
        {query.isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="small" color="#25d366" />
          </View>
        ) : messages.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No messages stored for this chat yet.</Text>
            <Text style={styles.emptySub}>
              Messages appear here as they are sent or received, and as WhatsApp history sync
              batches are processed after pairing. Contacts synced from your address book start
              without message history.
            </Text>
          </View>
        ) : (
          <View style={styles.messagesStack}>
            {messages.map((message, index) => {
              const showDateSeparator =
                index === 0 || dayKey(message.timestamp) !== dayKey(messages[index - 1].timestamp)
              return (
                <View key={message.id} style={styles.messageItem}>
                  {showDateSeparator ? (
                    <View style={styles.dateSeparatorWrap}>
                      <View style={styles.datePill}>
                        <Text style={styles.datePillText}>
                          {new Date(message.timestamp).toLocaleDateString(undefined, {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </Text>
                      </View>
                    </View>
                  ) : null}
                  <MessageBubble
                    message={message}
                    quoted={replyTarget(message)}
                    deviceId={deviceId}
                  />
                </View>
              )
            })}
          </View>
        )}
      </ScrollView>

      <View style={styles.paginationBar}>
        <Text style={styles.totalText}>{total} messages</Text>
        <View style={styles.paginationActions}>
          {canFetchHistory ? (
            <TouchableOpacity
              style={[styles.ghostBtn, historyMutation.isPending && styles.btnDisabled]}
              disabled={historyMutation.isPending}
              onPress={() => historyMutation.mutate(undefined)}
              activeOpacity={0.75}
            >
              <Text style={styles.ghostBtnText}>⏱ Fetch older from phone</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            style={[styles.outlineBtn, !canNewer && styles.btnDisabled]}
            disabled={!canNewer}
            onPress={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
            activeOpacity={0.8}
          >
            <Text style={styles.outlineBtnText}>Newer</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.outlineBtn, !canOlder && styles.btnDisabled]}
            disabled={!canOlder}
            onPress={() => setOffset(offset + PAGE_SIZE)}
            activeOpacity={0.8}
          >
            <Text style={styles.outlineBtnText}>Older</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.composer}>
        <ScheduleFields draft={scheduleDraft} patch={patchSchedule} />
        <View style={styles.composerRow}>
          <TextInput
            style={styles.composerInput}
            placeholder="Type a message"
            placeholderTextColor="#8696a0"
            value={draft}
            onChangeText={setDraft}
            multiline
          />
          <TouchableOpacity
            style={[styles.sendBtn, isSendDisabled && styles.btnDisabled]}
            onPress={onSend}
            disabled={isSendDisabled}
            activeOpacity={0.8}
          >
            {sendMutation.isPending ? (
              <ActivityIndicator size="small" color="#0b141a" />
            ) : (
              <Text style={styles.sendBtnText}>➤ Send</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'column',
    gap: 10,
    backgroundColor: '#0b141a',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingBottom: 10,
  },
  headerMeta: {
    flex: 1,
    flexDirection: 'column',
    gap: 2,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#e9edef',
  },
  headerJid: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#8696a0',
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  searchInput: {
    flex: 1,
    minWidth: 180,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    color: '#e9edef',
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switchLabel: {
    fontSize: 13,
    color: '#8696a0',
  },
  messageList: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
  },
  messageListContent: {
    padding: 12,
    flexGrow: 1,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: 24,
  },
  emptyTitle: {
    fontSize: 14,
    color: '#8696a0',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 12,
    color: '#8696a0',
    textAlign: 'center',
  },
  messagesStack: {
    flexDirection: 'column',
    gap: 8,
  },
  messageItem: {
    flexDirection: 'column',
    gap: 4,
  },
  dateSeparatorWrap: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  datePill: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  datePillText: {
    fontSize: 11,
    color: '#aebac1',
  },
  bubbleRow: {
    flexDirection: 'row',
  },
  bubbleRowRight: {
    justifyContent: 'flex-end',
  },
  bubbleRowLeft: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '78%',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  bubbleOut: {
    backgroundColor: '#005c4b',
    borderBottomRightRadius: 4,
  },
  bubbleIn: {
    backgroundColor: '#202c33',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#2a3942',
  },
  senderName: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#25d366',
    marginBottom: 2,
  },
  quotedBox: {
    borderLeftWidth: 2,
    borderLeftColor: '#25d366',
    backgroundColor: 'rgba(11, 20, 26, 0.45)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 4,
  },
  quotedAuthor: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: '#25d366',
  },
  quotedBody: {
    fontSize: 12,
    color: '#e9edef',
  },
  quotedPlaceholder: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#8696a0',
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#e9edef',
  },
  reactionsText: {
    fontSize: 12,
    marginTop: 4,
    color: '#e9edef',
  },
  timestampText: {
    fontSize: 10,
    color: '#aebac1',
    textAlign: 'right',
    marginTop: 4,
  },
  paginationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  totalText: {
    fontSize: 12,
    color: '#8696a0',
  },
  paginationActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  ghostBtn: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  ghostBtnText: {
    fontSize: 12,
    color: '#25d366',
    fontWeight: '500',
  },
  outlineBtn: {
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  outlineBtnText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#e9edef',
  },
  btnDisabled: {
    opacity: 0.45,
  },
  composer: {
    flexDirection: 'column',
    gap: 10,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  composerInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    color: '#e9edef',
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sendBtn: {
    borderRadius: 10,
    backgroundColor: '#25d366',
    paddingHorizontal: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
})
