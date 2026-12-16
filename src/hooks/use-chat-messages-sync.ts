import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getChatMessages, type ChatInfo, type MessageInfo } from '../api/chat'
import { sendText } from '../api/send'
import { isGroupJid } from '../components/chats/chat-list-pane'
import {
  extractDeletedMessageIdsFromEvent,
  type LocalMessagePatch,
} from '../components/chats/message-actions-sheet'
import type { ComposerReplyTarget } from '../components/chats/message-composer'
import { chatMessagesQueryKey } from '../features/chat/device-scope'
import { chatDisplayName } from '../features/chat/display-name'
import {
  extractIncomingMessageFromEvent,
  formatSenderLabel,
  isGroupAdminFromChat,
  repliedToId,
  senderColorFor,
  sortMessagesChronologically,
  upsertMessageIntoCache,
} from '../features/chat/message-pane-helpers'
import { useScheduleDraft } from '../features/send/use-schedule-draft'
import { classifyWsEvent, onWsEvent } from '../lib/events'
import { connectionPlaceholder, trackedQueryFn } from '../lib/private-query'
import { useConnection } from '../stores/connection'
import { useActionMutation } from './use-action-mutation'
import { useNetInfoOnline } from './use-net-info-online'

const MESSAGE_PAGE_SIZE = 30

type ChatMessagesQueryData = Awaited<ReturnType<typeof getChatMessages>>

interface PendingLocalReply {
  repliedId: string
  content: string
  sentAt: number
}

export function useChatMessagesSync({
  chat,
  deviceId,
  replyTargetId,
  onClearReplyTarget,
  onOptimisticMessageSent,
}: {
  chat: ChatInfo
  deviceId: string
  replyTargetId: string | null
  onClearReplyTarget: () => void
  onOptimisticMessageSent: (optimisticId: string) => void
}) {
  const queryClient = useQueryClient()
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()

  const knownMessagesRef = useRef>(new Map())
  const pendingRepliesRef = useRef<PendingLocalReply[]>([])

  const [search] = useState('')
  const [mediaOnly] = useState(false)
  const [draft, setDraft] = useState('')
  const [patches, setPatches] = useState<Record<string, LocalMessagePatch>>({})
  const [newlyArrivedIds, setNewlyArrivedIds] = useState<Set<string>>(() => new Set())
  const [localReplyByMsgId, setLocalReplyByMsgId] = useState<Record<string, string>>({})

  const { draft: scheduleDraft, patch: patchSchedule, reset: resetSchedule } = useScheduleDraft()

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
    placeholderData: connectionPlaceholder<ChatMessagesQueryData>(connectionId),
  })

  useEffect(() => {
    knownMessagesRef.current = new Map<string, MessageInfo>()
    pendingRepliesRef.current = []
    setNewlyArrivedIds(new Set())
    setLocalReplyByMsgId({})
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
          upsertMessageIntoCache(old, incomingMessage) as ChatMessagesQueryData | undefined,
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
          onOptimisticMessageSent(optimisticId)
          setNewlyArrivedIds((prev) => {
            const next = new Set(prev)
            next.add(optimisticId)
            return next
          })
          queryClient.setQueryData<ChatMessagesQueryData | undefined>(queryKey, (old) =>
            upsertMessageIntoCache(old, optimisticMsg) as ChatMessagesQueryData | undefined,
          )
        }
        setDraft('')
        onClearReplyTarget()
        resetSchedule()
        void queryClient.invalidateQueries({
          queryKey: ['chat-messages', deviceId, chat.jid],
        })
      },
    },
  )

  const getReplyTarget = useCallback(
    (message: MessageInfo) => {
      const id = repliedToId(message, localReplyByMsgId)
      return id === undefined ? undefined : (messagesById.get(id) ?? null)
    },
    [localReplyByMsgId, messagesById],
  )

  return {
    isInitialLoading: query.isLoading && !query.data,
    messages,
    resolvedChat,
    displayTitle,
    isGroup,
    isGroupAdmin,
    patches,
    setPatches,
    newlyArrivedIds,
    draft,
    setDraft,
    scheduleDraft,
    patchSchedule,
    composerReplyTarget,
    sendMutation,
    getReplyTarget,
  }
}
