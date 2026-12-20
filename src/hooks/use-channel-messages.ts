import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getChatMessages, type ChatInfo, type MessageInfo } from '../api/chat'
import { sendText } from '../api/send'
import { chatMessagesQueryKey } from '../features/chat/device-scope'
import {
  CHANNEL_MESSAGE_FILTERS,
  MESSAGE_PAGE_SIZE,
  sortMessagesChronologically,
} from '../features/update/newsletter-helpers'
import { useActionMutation } from './use-action-mutation'
import { useNetInfoOnline } from './use-net-info-online'
import { mergeByKey, readBucket, writeBucket } from '../lib/device-sync-storage'
import { isUpdatesEvent, onWsEvent } from '../lib/events'
import { connectionPlaceholder, trackedQueryFn } from '../lib/private-query'
import { useConnection } from '../stores/connection'

type SyncRecord = Record<string, unknown>

function toRecord(msg: MessageInfo): SyncRecord {
  return { ...(msg as unknown as SyncRecord) }
}

function toMessage(record: SyncRecord): MessageInfo {
  return record as unknown as MessageInfo
}

function resolveMessageKey(item: SyncRecord): string {
  const msg = item as unknown as MessageInfo & {
    message_id?: string
    stanza_id?: string
    key_id?: string
  }
  return String(
    msg.id ||
      msg.message_id ||
      msg.stanza_id ||
      msg.key_id ||
      `${msg.timestamp ?? ''}:${msg.content ?? ''}`,
  )
}

function mergeMessageLists(current: MessageInfo[], incoming: MessageInfo[]): MessageInfo[] {
  const merged = mergeByKey(
    current.map(toRecord),
    incoming.map(toRecord),
    resolveMessageKey,
  )
  return merged.map(toMessage)
}

export function useChannelMessages(chat: ChatInfo, deviceId: string) {
  const queryClient = useQueryClient()
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const [draft, setDraft] = useState('')
  const [storedMessages, setStoredMessages] = useState<MessageInfo[]>([])
  const [hydrated, setHydrated] = useState(false)

  const queryKey = useMemo(
    () =>
      chatMessagesQueryKey(
        deviceId,
        chat.jid,
        CHANNEL_MESSAGE_FILTERS,
        connectionId,
      ),
    [chat.jid, connectionId, deviceId],
  )

  useEffect(() => {
    let active = true
    setHydrated(false)
    setStoredMessages([])

    if (!deviceId || !chat.jid) {
      setHydrated(true)
      return
    }

    void readBucket<SyncRecord[]>('messages', deviceId, chat.jid, []).then((cached) => {
      if (!active) return
      if (Array.isArray(cached) && cached.length > 0) {
        setStoredMessages(cached.map(toMessage))
      }
      setHydrated(true)
    })

    return () => {
      active = false
    }
  }, [chat.jid, deviceId])

  const query = useQuery({
    queryKey,
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(chat.jid, { limit: MESSAGE_PAGE_SIZE, offset: 0 }, deviceId),
    ),
    enabled: connectionId !== null,
    networkMode: 'offlineFirst',
    refetchOnWindowFocus: networkOnline,
    refetchOnReconnect: true,
    staleTime: 30_000,
    gcTime: 24 * 60 * 60_000,
    notifyOnChangeProps: ['data', 'error'],
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getChatMessages>>>(connectionId),
  })

  const { refetch } = query

  useEffect(() => {
    const remoteMessages = query.data?.data
    if (!deviceId || !chat.jid || !Array.isArray(remoteMessages) || remoteMessages.length === 0) {
      return
    }

    setStoredMessages((prev) => {
      const merged = mergeMessageLists(prev, remoteMessages)
      void writeBucket('messages', deviceId, chat.jid, merged.map(toRecord))
      return merged
    })
  }, [chat.jid, deviceId, query.data?.data])

  useEffect(() => {
    if (!networkOnline) return
    return onWsEvent((event) => {
      if (isUpdatesEvent(String(event.code || ''))) {
        void refetch()
      }
    })
  }, [networkOnline, refetch])

  const messages = useMemo(() => {
    const remote = query.data?.data ?? []
    const combined =
      remote.length > 0 ? mergeMessageLists(storedMessages, remote) : storedMessages
    return sortMessagesChronologically(combined)
  }, [query.data?.data, storedMessages])

  const responseChat = query.data?.chat_info
  const resolvedChat =
    responseChat?.jid === chat.jid ? { ...chat, ...responseChat } : chat

  const sendMutation = useActionMutation(
    (message: string) => sendText({ phone: chat.jid, message }),
    {
      successMessage: 'Channel post sent',
      onSuccess: () => {
        setDraft('')
        void queryClient.invalidateQueries({
          queryKey: ['chat-messages', deviceId, chat.jid],
        })
      },
    },
  )

  const handleSend = () => {
    const trimmed = draft.trim()
    if (!trimmed || sendMutation.isPending) return
    sendMutation.mutate(trimmed)
  }

  return {
    isLoading: !hydrated && messages.length === 0 && query.isLoading,
    messages,
    resolvedChat,
    draft,
    setDraft,
    handleSend,
    isSending: sendMutation.isPending,
  }
}
