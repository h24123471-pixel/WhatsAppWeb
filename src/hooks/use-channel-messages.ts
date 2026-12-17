import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getChatMessages, type ChatInfo } from '../api/chat'
import { sendText } from '../api/send'
import { chatMessagesQueryKey } from '../features/chat/device-scope'
import {
  CHANNEL_MESSAGE_FILTERS,
  MESSAGE_PAGE_SIZE,
  sortMessagesChronologically,
} from '../features/update/newsletter-helpers'
import { useActionMutation } from './use-action-mutation'
import { useNetInfoOnline } from './use-net-info-online'
import { isUpdatesEvent, onWsEvent } from '../lib/events'
import { connectionPlaceholder, trackedQueryFn } from '../lib/private-query'
import { useConnection } from '../stores/connection'

export function useChannelMessages(chat: ChatInfo, deviceId: string) {
  const queryClient = useQueryClient()
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const [draft, setDraft] = useState('')

  const query = useQuery({
    queryKey: chatMessagesQueryKey(
      deviceId,
      chat.jid,
      CHANNEL_MESSAGE_FILTERS,
      connectionId,
    ),
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(chat.jid, { limit: MESSAGE_PAGE_SIZE, offset: 0 }, deviceId),
    ),
    enabled: connectionId !== null,
    networkMode: 'offlineFirst',
    refetchOnWindowFocus: networkOnline,
    refetchOnReconnect: true,
    staleTime: 30_000,
    gcTime: 24 * 60 * 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getChatMessages>>>(connectionId),
  })

  const { refetch } = query

  useEffect(() => {
    if (!networkOnline) return
    return onWsEvent((event) => {
      if (isUpdatesEvent(String(event.code || ''))) {
        void refetch()
      }
    })
  }, [networkOnline, refetch])

  const messages = useMemo(
    () => sortMessagesChronologically(query.data?.data ?? []),
    [query.data?.data],
  )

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
    isLoading: query.isLoading,
    messages,
    resolvedChat,
    draft,
    setDraft,
    handleSend,
    isSending: sendMutation.isPending,
  }
}
