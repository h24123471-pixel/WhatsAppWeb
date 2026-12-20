import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listChats, type ChatInfo } from '../api/chat'
import type { NewsletterMetadata } from '../api/newsletter'
import { chatListQueryKey } from '../features/chat/device-scope'
import { useFollowedNewsletters } from '../features/newsletter/channel'
import {
  buildNewsletterMetaMap,
  CHANNEL_FULL_LIST_FILTERS,
  mergeNewsletterChannels,
} from '../features/update/newsletter-helpers'
import { useNetInfoOnline } from './use-net-info-online'
import { mergeByKey, readBucket, writeBucket } from '../lib/device-sync-storage'
import { isUpdatesEvent, onWsEvent } from '../lib/events'
import { connectionPlaceholder, trackedQueryFn } from '../lib/private-query'
import { useConnection } from '../stores/connection'

interface StoredChannelsSnapshot {
  chats: ChatInfo[]
  newsletters: NewsletterMetadata[]
}

const EMPTY_SNAPSHOT: StoredChannelsSnapshot = {
  chats: [],
  newsletters: [],
}

function mergeChatItems(existing: ChatInfo[], incoming: ChatInfo[]): ChatInfo[] {
  return mergeByKey(
    existing as unknown as Record<string, unknown>[],
    incoming as unknown as Record<string, unknown>[],
    (item) => String(item.jid || '').toLowerCase(),
  ) as unknown as ChatInfo[]
}

function mergeNewsletterItems(
  existing: NewsletterMetadata[],
  incoming: NewsletterMetadata[],
): NewsletterMetadata[] {
  return mergeByKey(
    existing as unknown as Record<string, unknown>[],
    incoming as unknown as Record<string, unknown>[],
    (item) => String(item.jid || item.id || '').toLowerCase(),
  ) as unknown as NewsletterMetadata[]
}

export function useNewsletterChannels(deviceId: string) {
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const writeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastSavedFpRef = useRef('')

  const [storedSnapshot, setStoredSnapshot] =
    useState<StoredChannelsSnapshot>(EMPTY_SNAPSHOT)
  const [hydrated, setHydrated] = useState(false)

  const persistSnapshot = useCallback(
    (next: StoredChannelsSnapshot) => {
      if (!deviceId) return
      const fp = `${next.chats.length}:${next.newsletters.length}:${next.chats[0]?.jid ?? ''}`
      if (fp === lastSavedFpRef.current) return
      lastSavedFpRef.current = fp

      if (writeTimerRef.current) clearTimeout(writeTimerRef.current)
      writeTimerRef.current = setTimeout(() => {
        void writeBucket('channels', deviceId, 'list', next)
      }, 300)
    },
    [deviceId],
  )

  useEffect(() => {
    let active = true
    lastSavedFpRef.current = ''
    setHydrated(false)

    void readBucket<StoredChannelsSnapshot>(
      'channels',
      deviceId,
      'list',
      EMPTY_SNAPSHOT,
    ).then((cached) => {
      if (!active) return
      setStoredSnapshot({
        chats: Array.isArray(cached?.chats) ? cached.chats : [],
        newsletters: Array.isArray(cached?.newsletters) ? cached.newsletters : [],
      })
      setHydrated(true)
    })

    return () => {
      active = false
      if (writeTimerRef.current) clearTimeout(writeTimerRef.current)
    }
  }, [deviceId])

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
    if (!hydrated) return
    const remoteChats = query.data?.data ?? []
    const remoteNewsletters = newslettersQuery.data?.data ?? []
    if (remoteChats.length === 0 && remoteNewsletters.length === 0) return

    setStoredSnapshot((prev) => {
      const next: StoredChannelsSnapshot = {
        chats:
          remoteChats.length > 0
            ? mergeChatItems(prev.chats, remoteChats)
            : prev.chats,
        newsletters:
          remoteNewsletters.length > 0
            ? mergeNewsletterItems(prev.newsletters, remoteNewsletters)
            : prev.newsletters,
      }
      persistSnapshot(next)
      return next
    })
  }, [
    hydrated,
    newslettersQuery.data?.data,
    persistSnapshot,
    query.data?.data,
  ])

  useEffect(() => {
    if (!networkOnline) return
    return onWsEvent((event) => {
      if (isUpdatesEvent(String(event.code || ''))) {
        void refetch()
      }
    })
  }, [networkOnline, refetch])

  const mergedNewsletters = useMemo(
    () => mergeNewsletterItems(storedSnapshot.newsletters, newslettersQuery.data?.data ?? []),
    [newslettersQuery.data?.data, storedSnapshot.newsletters],
  )

  const newsletterMetaByJid = useMemo(
    () => buildNewsletterMetaMap(mergedNewsletters),
    [mergedNewsletters],
  )

  const mergedChats = useMemo(
    () => mergeChatItems(storedSnapshot.chats, query.data?.data ?? []),
    [query.data?.data, storedSnapshot.chats],
  )

  const channelChats = useMemo(
    () => mergeNewsletterChannels(mergedChats, newsletterMetaByJid),
    [mergedChats, newsletterMetaByJid],
  )

  return {
    isLoading: !hydrated && channelChats.length === 0 && (query.isLoading || newslettersQuery.isLoading),
    channelChats,
    newsletterMetaByJid,
  }
}
