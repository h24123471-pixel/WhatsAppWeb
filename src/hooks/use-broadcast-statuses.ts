import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import { mergeByKey, readBucket, writeBucket } from '../lib/device-sync-storage'
import { connectionPlaceholder, trackedQueryFn } from '../lib/private-query'
import { useConnection } from '../stores/connection'
import { useNetInfoOnline } from './use-net-info-online'

export interface StoredStatusProfile {
  jid: string
  name: string
  updatedAt: number
}

const statusMemoryCache = new Map<string, StatusEntry[]>()
const statusProfilesMemoryCache = new Map<string, Record<string, StoredStatusProfile>>()

function mergeStatusEntries(
  existing: StatusEntry[],
  incoming: StatusEntry[],
): StatusEntry[] {
  return mergeByKey(
    existing as unknown as Record<string, unknown>[],
    incoming as unknown as Record<string, unknown>[],
    (item) => String(item.senderJid || item.id || '').toLowerCase(),
  ) as unknown as StatusEntry[]
}

function statusFingerprint(entries: StatusEntry[]): string {
  if (entries.length === 0) return '0'
  const first = entries[0]
  const last = entries[entries.length - 1]
  return `${entries.length}:${first?.senderJid ?? ''}:${first?.timestamp ?? ''}:${last?.senderJid ?? ''}:${last?.timestamp ?? ''}`
}

function extractProfilesMap(
  entries: StatusEntry[],
  base: Record<string, StoredStatusProfile> = {},
): Record<string, StoredStatusProfile> {
  const next: Record<string, StoredStatusProfile> = { ...base }
  const now = Date.now()
  for (const entry of entries) {
    const key = (entry.senderJid || '').toLowerCase()
    if (!key) continue
    const name = (entry.senderName || '').trim()
    if (!name) continue
    const prev = next[key]
    if (!prev || prev.name !== name) {
      next[key] = { jid: entry.senderJid, name, updatedAt: now }
    }
  }
  return next
}

export function useBroadcastStatuses(deviceId: string) {
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()

  const [selectedStatusJid, setSelectedStatusJid] = useState<string | null>(null)
  const [showAllStatuses, setShowAllStatuses] = useState(false)
  const [storedEntries, setStoredEntries] = useState<StatusEntry[]>(() =>
    deviceId ? statusMemoryCache.get(deviceId) ?? [] : [],
  )
  const [storedProfiles, setStoredProfiles] = useState<
    Record<string, StoredStatusProfile>
  >(() => (deviceId ? statusProfilesMemoryCache.get(deviceId) ?? {} : {}))
  const [hydrated, setHydrated] = useState(false)

  const writeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const profileWriteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastSavedFpRef = useRef('')
  const lastSavedProfilesFpRef = useRef('')

  useEffect(() => {
    setShowAllStatuses(false)
    setSelectedStatusJid(null)
  }, [deviceId])

  // 1. Hydrate status_entries na profiles (memory first, kisha AsyncStorage)
  useEffect(() => {
    if (!deviceId) return
    let active = true
    lastSavedFpRef.current = ''
    lastSavedProfilesFpRef.current = ''
    setHydrated(false)

    const memEntries = statusMemoryCache.get(deviceId)
    if (memEntries?.length) {
      setStoredEntries(memEntries)
    }
    const memProfiles = statusProfilesMemoryCache.get(deviceId)
    if (memProfiles && Object.keys(memProfiles).length > 0) {
      setStoredProfiles(memProfiles)
    }

    void Promise.all([
      readBucket<StatusEntry[]>('messages', deviceId, 'status_entries', []),
      readBucket<Record<string, StoredStatusProfile>>(
        'profiles',
        deviceId,
        'status_profiles',
        {},
      ),
    ]).then(([cachedEntries, cachedProfiles]) => {
      if (!active) return

      const safeEntries = Array.isArray(cachedEntries) ? cachedEntries : []
      if (safeEntries.length > 0) {
        statusMemoryCache.set(deviceId, safeEntries)
        lastSavedFpRef.current = statusFingerprint(safeEntries)
        setStoredEntries((prev) =>
          prev.length > 0 ? mergeStatusEntries(safeEntries, prev) : safeEntries,
        )
      }

      if (cachedProfiles && typeof cachedProfiles === 'object') {
        const mergedProfiles = {
          ...cachedProfiles,
          ...(statusProfilesMemoryCache.get(deviceId) ?? {}),
        }
        statusProfilesMemoryCache.set(deviceId, mergedProfiles)
        lastSavedProfilesFpRef.current = String(Object.keys(mergedProfiles).length)
        setStoredProfiles(mergedProfiles)
      }

      setHydrated(true)
    })

    return () => {
      active = false
      if (writeTimerRef.current) clearTimeout(writeTimerRef.current)
      if (profileWriteTimerRef.current) clearTimeout(profileWriteTimerRef.current)
    }
  }, [deviceId])

  const chatsQuery = useQuery({
    queryKey: chatListQueryKey(deviceId, STATUS_FULL_LIST_FILTERS, connectionId),
    queryFn: trackedQueryFn(connectionId, () => listChats({ limit: 150, offset: 0 }, deviceId)),
    enabled: Boolean(deviceId) && connectionId !== null,
    networkMode: 'offlineFirst',
    staleTime: 60_000,
    gcTime: 24 * 60 * 60_000,
    notifyOnChangeProps: ['data'],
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
    networkMode: 'offlineFirst',
    staleTime: 30_000,
    gcTime: 24 * 60 * 60_000,
    refetchInterval:
      connectionId !== null && networkOnline ? STATUS_POLL_MS : false,
    refetchIntervalInBackground: false,
    notifyOnChangeProps: ['data'],
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getChatMessages>>>(connectionId),
  })

  const remoteEntries = useMemo<StatusEntry[]>(
    () =>
      buildStatusEntries(
        chatsQuery.data?.data ?? [],
        statusMessagesQuery.data?.data ?? [],
      ),
    [chatsQuery.data?.data, statusMessagesQuery.data?.data],
  )

  const persistEntries = useCallback(
    (entries: StatusEntry[]) => {
      if (!deviceId || entries.length === 0) return
      const fp = statusFingerprint(entries)
      if (fp === lastSavedFpRef.current) return
      lastSavedFpRef.current = fp

      if (writeTimerRef.current) clearTimeout(writeTimerRef.current)
      writeTimerRef.current = setTimeout(() => {
        void writeBucket('messages', deviceId, 'status_entries', entries)
      }, 1000)
    },
    [deviceId],
  )

  const persistProfiles = useCallback(
    (profiles: Record<string, StoredStatusProfile>) => {
      if (!deviceId) return
      const keys = Object.keys(profiles)
      if (keys.length === 0) return
      const fp = `${keys.length}:${keys[0]}:${keys[keys.length - 1]}`
      if (fp === lastSavedProfilesFpRef.current) return
      lastSavedProfilesFpRef.current = fp

      if (profileWriteTimerRef.current) clearTimeout(profileWriteTimerRef.current)
      profileWriteTimerRef.current = setTimeout(() => {
        void writeBucket('profiles', deviceId, 'status_profiles', profiles)
      }, 1200)
    },
    [deviceId],
  )

  useEffect(() => {
    if (!hydrated || remoteEntries.length === 0) return
    setStoredEntries((prev) => {
      const merged = mergeStatusEntries(prev, remoteEntries)
      statusMemoryCache.set(deviceId, merged)
      persistEntries(merged)
      return merged
    })

    setStoredProfiles((prev) => {
      const nextProfiles = extractProfilesMap(remoteEntries, prev)
      statusProfilesMemoryCache.set(deviceId, nextProfiles)
      persistProfiles(nextProfiles)
      return nextProfiles
    })
  }, [deviceId, hydrated, persistEntries, persistProfiles, remoteEntries])

  const statusEntries = useMemo<StatusEntry[]>(() => {
    const base =
      remoteEntries.length === 0
        ? storedEntries
        : storedEntries.length === 0
          ? remoteEntries
          : mergeStatusEntries(storedEntries, remoteEntries)

    if (Object.keys(storedProfiles).length === 0) return base

    return base.map((entry) => {
      const cached = storedProfiles[(entry.senderJid || '').toLowerCase()]
      if (!cached || entry.senderName?.trim()) return entry
      return { ...entry, senderName: cached.name }
    })
  }, [remoteEntries, storedEntries, storedProfiles])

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

  const isLoading =
    !hydrated &&
    statusEntries.length === 0 &&
    (chatsQuery.isLoading || statusMessagesQuery.isLoading)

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
    storedProfiles,
  }
}
