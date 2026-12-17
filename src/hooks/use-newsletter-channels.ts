import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listChats } from '../api/chat'
import { chatListQueryKey } from '../features/chat/device-scope'
import { useFollowedNewsletters } from '../features/newsletter/channel'
import {
  buildNewsletterMetaMap,
  CHANNEL_FULL_LIST_FILTERS,
  mergeNewsletterChannels,
} from '../features/update/newsletter-helpers'
import { useNetInfoOnline } from './use-net-info-online'
import { isUpdatesEvent, onWsEvent } from '../lib/events'
import { connectionPlaceholder, trackedQueryFn } from '../lib/private-query'
import { useConnection } from '../stores/connection'

export function useNewsletterChannels(deviceId: string) {
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()

  const query = useQuery({
    queryKey: chatListQueryKey(deviceId, CHANNEL_FULL_LIST_FILTERS, connectionId),
    queryFn: trackedQueryFn(connectionId, () => listChats({ limit: 150, offset: 0 }, deviceId)),
    enabled: Boolean(deviceId) && connectionId !== null,
    networkMode: 'offlineFirst',
    refetchOnWindowFocus: networkOnline,
    refetchOnReconnect: true,
    staleTime: 5 * 60_000,
    gcTime: 24 * 60 * 60_000,
    placeholderData: connectionPlaceholder<Awaited<ReturnType<typeof listChats>>>(connectionId),
  })

  const newslettersQuery = useFollowedNewsletters()
  const { refetch } = query

  useEffect(() => {
    if (!networkOnline) return
    return onWsEvent((event) => {
      if (isUpdatesEvent(String(event.code || ''))) {
        void refetch()
      }
    })
  }, [networkOnline, refetch])

  const newsletterMetaByJid = useMemo(
    () => buildNewsletterMetaMap(newslettersQuery.data?.data ?? []),
    [newslettersQuery.data?.data],
  )

  const channelChats = useMemo(
    () => mergeNewsletterChannels(query.data?.data ?? [], newsletterMetaByJid),
    [query.data?.data, newsletterMetaByJid],
  )

  return {
    isLoading: query.isLoading || newslettersQuery.isLoading,
    channelChats,
    newsletterMetaByJid,
  }
}
