import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getChatMessages, listChats } from '../api/chat'
import { chatListQueryKey, chatMessagesQueryKey } from '../features/chat/device-scope'
import {
  buildStatusEntries,
  INITIAL_STATUS_VISIBLE,
  STATUS_BROADCAST_JID,
  STATUS_FETCH_LIMIT,
  STATUS_FULL_LIST_FILTERS,
  STATUS_MESSAGE_FILTERS,
  STATUS_POLL_MS,
  type StatusEntry,
} from '../features/update/status-helpers'
import { connectionPlaceholder, trackedQueryFn } from '../lib/private-query'
import { useConnection } from '../stores/connection'

export function useBroadcastStatuses(deviceId: string) {
  const connectionId = useConnection((state) => state.connectionId)
  const [selectedStatusJid, setSelectedStatusJid] = useState<string | null>(null)
  const [showAllStatuses, setShowAllStatuses] = useState(false)

  useEffect(() => {
    setShowAllStatuses(false)
    setSelectedStatusJid(null)
  }, [deviceId])

  const chatsQuery = useQuery({
    queryKey: chatListQueryKey(deviceId, STATUS_FULL_LIST_FILTERS, connectionId),
    queryFn: trackedQueryFn(connectionId, () => listChats({ limit: 150, offset: 0 }, deviceId)),
    enabled: Boolean(deviceId) && connectionId !== null,
    placeholderData: connectionPlaceholder<Awaited<ReturnType<typeof listChats>>>(connectionId),
  })

  const statusMessagesQuery = useQuery({
    queryKey: chatMessagesQueryKey(
      deviceId,
      STATUS_BROADCAST_JID,
      STATUS_MESSAGE_FILTERS,
      connectionId,
    ),
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(
        STATUS_BROADCAST_JID,
        { limit: STATUS_FETCH_LIMIT, offset: 0 },
        deviceId,
      ),
    ),
    enabled: Boolean(deviceId) && connectionId !== null,
    refetchInterval: connectionId !== null ? STATUS_POLL_MS : false,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getChatMessages>>>(connectionId),
  })

  const statusEntries = useMemo<StatusEntry[]>(
    () =>
      buildStatusEntries(
        chatsQuery.data?.data ?? [],
        statusMessagesQuery.data?.data ?? [],
      ),
    [chatsQuery.data?.data, statusMessagesQuery.data?.data],
  )

  const activeStatusEntry = useMemo(
    () =>
      selectedStatusJid
        ? statusEntries.find(
            (entry) => entry.senderJid.toLowerCase() === selectedStatusJid.toLowerCase(),
          ) ?? null
        : null,
    [selectedStatusJid, statusEntries],
  )

  const hasExtraStatuses = statusEntries.length > INITIAL_STATUS_VISIBLE
  const extraStatusCount = Math.max(0, statusEntries.length - INITIAL_STATUS_VISIBLE)

  const visibleStatusEntries = useMemo(
    () =>
      showAllStatuses
        ? statusEntries
        : statusEntries.slice(0, INITIAL_STATUS_VISIBLE),
    [statusEntries, showAllStatuses],
  )

  const isLoading = chatsQuery.isLoading || statusMessagesQuery.isLoading

  return {
    isLoading,
    statusEntries,
    visibleStatusEntries,
    activeStatusEntry,
    selectedStatusJid,
    setSelectedStatusJid,
    showAllStatuses,
    setShowAllStatuses,
    hasExtraStatuses,
    extraStatusCount,
  }
}
