import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getChatMessages, listChats, type ChatInfo, type MessageInfo } from '../../api/chat'
import { downloadMedia } from '../../api/message'
import { sendText } from '../../api/send'
import { getUserAvatar } from '../../api/user'
import {
  chatListQueryKey,
  chatMessagesQueryKey,
  messageMediaQueryKey,
} from '../../features/chat/device-scope'
import { chatDisplayName, senderDisplayName } from '../../features/chat/display-name'
import { FormattedText } from '../../features/chat/formatted-text'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useAppInfo } from '../../hooks/use-app-info'
import { toApiError } from '../../lib/api-error'
import { isZeroTime } from '../../lib/format'
import { connectionPlaceholder, trackedQueryFn } from '../../lib/private-query'
import { rerootServerUrl } from '../../lib/url'
import { useConnection } from '../../stores/connection'

const STATUS_BROADCAST_JID = 'status@broadcast'
const INITIAL_STATUS_VISIBLE = 3
const STATUS_FETCH_LIMIT = 100
const STATUS_POLL_MS = 15_000
const FULL_LIST_FILTERS = { search: '', hasMedia: false, offset: 0 }
const MESSAGE_FILTERS = { search: '', mediaOnly: false, offset: 0 }

const AVATAR_PALETTE = [
  { bg: '#81c784', color: '#0a3312' },
  { bg: '#ce93d8', color: '#2d0b36' },
  { bg: '#ffb74d', color: '#3d2200' },
  { bg: '#ff8a65', color: '#3b1005' },
  { bg: '#ffd54f', color: '#3b2c00' },
  { bg: '#e57373', color: '#3b0a0a' },
]

const STATUS_TEXT_BACKGROUNDS = [
  '#1f3a2d',
  '#2c1e38',
  '#3b2914',
  '#172c3d',
]

export type StatusEntry = {
  id: string
  senderJid: string
  senderName: string
  timestamp: string
  chat: ChatInfo
  messages: MessageInfo[]
}

function avatarColorsFor(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length]
}

function statusTextBgFor(seed: string): string {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return STATUS_TEXT_BACKGROUNDS[hash % STATUS_TEXT_BACKGROUNDS.length]
}

function isStatusBroadcast(jid: string): boolean {
  return jid.toLowerCase().includes(STATUS_BROADCAST_JID)
}

function extractSenderJid(msg: MessageInfo): string {
  const raw = msg as MessageInfo & {
    sender_jid?: string
    sender?: string
    participant?: string
    from?: string
    jid?: string
  }
  const candidate =
    raw.sender_jid || raw.sender || raw.participant || raw.from || raw.jid || STATUS_BROADCAST_JID
  return candidate.includes('@') ? candidate : `${candidate}@s.whatsapp.net`
}

function sortMessagesChronologically(messages: MessageInfo[]): MessageInfo[] {
  return [...messages].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
}

function formatClock24(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

function formatStatusTime(timestamp: string | undefined, includeClock24 = false): string {
  if (!timestamp || isZeroTime(timestamp)) return ''
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) return ''

  const diffMs = Math.max(0, Date.now() - parsed.getTime())
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)

  let relativeLabel = 'Just now'
  if (diffSeconds < 60) {
    relativeLabel = 'Just now'
  } else if (diffMinutes < 60) {
    relativeLabel = `${diffMinutes} min`
  } else if (diffHours < 24) {
    relativeLabel = `${diffHours}h`
  } else {
    relativeLabel = `${diffDays}d`
  }

  if (!includeClock24) {
    return relativeLabel
  }

  return `${relativeLabel} · ${formatClock24(parsed)}`
}

export function PersonAvatar({
  jid,
  name,
  deviceId,
  size = 40,
  style,
}: {
  jid: string
  name: string
  deviceId: string
  size?: number
  style?: StyleProp<ViewStyle>
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const initial = name.slice(0, 1).toUpperCase() || 'S'
  const canLookup = connectionId !== null && Boolean(jid) && !isStatusBroadcast(jid)
  const palette = avatarColorsFor(jid || name)

  const avatarQuery = useQuery({
    queryKey: ['person-avatar', deviceId, jid, connectionId],
    queryFn: trackedQueryFn(connectionId, () => getUserAvatar({ phone: jid }, deviceId)),
    enabled: canLookup,
    retry: false,
    staleTime: 5 * 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getUserAvatar>>>(connectionId),
  })

  const avatarUrl = avatarQuery.data?.url

  return (
    <View
      style={[
        styles.avatarCircle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: palette.bg,
        },
        style,
      ]}
    >
      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.avatarImage} resizeMode="cover" />
      ) : (
        <Text style={[styles.avatarText, { color: palette.color, fontSize: Math.max(12, size * 0.4) }]}>
          {initial}
        </Text>
      )}
    </View>
  )
}

function StatusMediaStage({
  message,
  deviceId,
  onMediaProgress,
  onMediaEnded,
}: {
  message: MessageInfo
  deviceId: string
  onMediaProgress?: (percent: number) => void
  onMediaEnded?: () => void
}) {
  const baseUrl = useConnection((state) => state.baseUrl)
  const connectionId = useConnection((state) => state.connectionId)
  const { data: info } = useAppInfo()
  const chatJid = message.chat_jid || STATUS_BROADCAST_JID

  const query = useQuery({
    queryKey: messageMediaQueryKey(deviceId, message.id, chatJid, connectionId),
    queryFn: trackedQueryFn(connectionId, () => downloadMedia(message.id, chatJid, deviceId)),
    enabled: connectionId !== null && Boolean(message.id),
    staleTime: Infinity,
    retry: false,
  })

  if (query.isLoading) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color="#25d366" />
        <Text style={styles.mutedCaption}>Loading {message.media_type || 'media'}...</Text>
      </View>
    )
  }

  if (query.isError || !query.data) {
    return (
      <View style={styles.centerBox}>
        <Text style={styles.errorText}>
          {query.error ? toApiError(query.error).message : 'Failed to load media'}
        </Text>
      </View>
    )
  }

  const src = rerootServerUrl(baseUrl ?? '', query.data.file_path, info?.base_path ?? '')
  const type = (message.media_type || '').toLowerCase()

  if (type.includes('image')) {
    return (
      <Image
        key={message.id || src}
        source={{ uri: src }}
        onLoad={() => onMediaProgress?.(100)}
        style={styles.mediaImage}
        resizeMode="contain"
      />
    )
  }

  return (
    <View style={styles.mediaFallbackBox}>
      <Text style={styles.mediaTypeBadge}>{message.media_type || 'Attachment'}</Text>
      <Text style={styles.mediaFileName} numberOfLines={2}>
        {query.data.filename || message.content || 'Media status item'}
      </Text>
      <View style={styles.mediaActionsRow}>
        {src ? (
          <TouchableOpacity
            style={styles.openExternalBtn}
            onPress={() => void Linking.openURL(src)}
            activeOpacity={0.8}
          >
            <Text style={styles.openExternalBtnText}>Open externally</Text>
          </TouchableOpacity>
        ) : null}
        {onMediaEnded ? (
          <TouchableOpacity
            style={styles.nextItemBtn}
            onPress={() => {
              onMediaProgress?.(100)
              onMediaEnded()
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.nextItemBtnText}>Next</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  )
}

function StatusViewerModal({
  statusEntries,
  initialSenderJid,
  deviceId,
  onClose,
  onChangeSender,
}: {
  statusEntries: StatusEntry[]
  initialSenderJid: string
  deviceId: string
  onClose: () => void
  onChangeSender: (senderJid: string) => void
}) {
  const queryClient = useQueryClient()
  const connectionId = useConnection((state) => state.connectionId)
  const [senderJid, setSenderJid] = useState(initialSenderJid)
  const [activeIndex, setActiveIndex] = useState(0)
  const [currentProgress, setCurrentProgress] = useState(0)
  const [draft, setDraft] = useState('')

  useEffect(() => {
    setSenderJid(initialSenderJid)
    setActiveIndex(0)
    setCurrentProgress(0)
  }, [initialSenderJid])

  const senderIndex = useMemo(
    () =>
      statusEntries.findIndex(
        (entry) => entry.senderJid.toLowerCase() === senderJid.toLowerCase(),
      ),
    [statusEntries, senderJid],
  )

  const currentEntry =
    senderIndex >= 0
      ? statusEntries[senderIndex]
      : statusEntries.find(
          (entry) => entry.senderJid.toLowerCase() === initialSenderJid.toLowerCase(),
        ) ?? statusEntries[0]

  const broadcastQuery = useQuery({
    queryKey: chatMessagesQueryKey(deviceId, STATUS_BROADCAST_JID, MESSAGE_FILTERS, connectionId),
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(STATUS_BROADCAST_JID, { limit: STATUS_FETCH_LIMIT, offset: 0 }, deviceId),
    ),
    enabled: connectionId !== null,
    staleTime: 60_000,
    placeholderData: connectionPlaceholder<Awaited<ReturnType<typeof getChatMessages>>>(connectionId),
  })

  const items = useMemo(() => {
    if (!currentEntry) return []
    const allBroadcast = broadcastQuery.data?.data ?? []
    const matched = allBroadcast.filter(
      (msg) => extractSenderJid(msg).toLowerCase() === currentEntry.senderJid.toLowerCase(),
    )
    const source = matched.length > 0 ? matched : currentEntry.messages
    return sortMessagesChronologically(source)
  }, [broadcastQuery.data?.data, currentEntry])

  useEffect(() => {
    if (activeIndex >= items.length && items.length > 0) {
      setActiveIndex(0)
    }
  }, [activeIndex, items.length])

  const currentMessage = items[activeIndex] ?? currentEntry?.messages[0]
  const hasMedia = Boolean(currentMessage?.media_type)

  useEffect(() => {
    setCurrentProgress(hasMedia ? 0 : 100)
  }, [activeIndex, currentMessage?.id, hasMedia])

  const goToSender = useCallback(
    (nextIdx: number, startAtEnd = false) => {
      const target = statusEntries[nextIdx]
      if (!target) return
      setSenderJid(target.senderJid)
      onChangeSender(target.senderJid)
      const targetCount = target.messages.length
      setActiveIndex(startAtEnd && targetCount > 0 ? targetCount - 1 : 0)
      setCurrentProgress(0)
    },
    [onChangeSender, statusEntries],
  )

  const handleNext = useCallback(() => {
    if (activeIndex < items.length - 1) {
      setActiveIndex((prev) => prev + 1)
      setCurrentProgress(0)
      return
    }
    if (senderIndex >= 0 && senderIndex < statusEntries.length - 1) {
      goToSender(senderIndex + 1, false)
    }
  }, [activeIndex, goToSender, items.length, senderIndex, statusEntries.length])

  const handlePrev = useCallback(() => {
    if (activeIndex > 0) {
      setActiveIndex((prev) => prev - 1)
      setCurrentProgress(0)
      return
    }
    if (senderIndex > 0) {
      goToSender(senderIndex - 1, true)
    }
  }, [activeIndex, goToSender, senderIndex])

  const replyTargetJid = currentEntry
    ? isStatusBroadcast(currentEntry.senderJid)
      ? STATUS_BROADCAST_JID
      : currentEntry.senderJid
    : STATUS_BROADCAST_JID

  const sendMutation = useActionMutation(
    (message: string) => sendText({ phone: replyTargetJid, message }),
    {
      successMessage: 'Reply sent',
      onSuccess: () => {
        setDraft('')
        void queryClient.invalidateQueries({ queryKey: ['chat-messages', deviceId, replyTargetJid] })
      },
    },
  )

  if (!currentEntry) return null

  const canPrev = activeIndex > 0 || senderIndex > 0
  const canNext =
    activeIndex < items.length - 1 || (senderIndex >= 0 && senderIndex < statusEntries.length - 1)

  const onReply = () => {
    const trimmed = draft.trim()
    if (!trimmed || sendMutation.isPending) return
    sendMutation.mutate(trimmed)
  }

  const textContent = currentMessage?.content?.trim() || ''
  const headerTimeLabel =
    formatStatusTime(currentMessage?.timestamp || currentEntry.timestamp, true) || 'Just now'

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.viewerBackdrop} onPress={onClose}>
        <Pressable style={styles.viewerSheet} onPress={() => {}}>
          {items.length > 1 ? (
            <View style={styles.progressRow}>
              {items.map((msg, idx) => {
                const fillPercent =
                  idx < activeIndex ? 100 : idx === activeIndex ? currentProgress : 0

                return (
                  <TouchableOpacity
                    key={msg.id || idx}
                    style={styles.progressTrack}
                    onPress={() => {
                      setActiveIndex(idx)
                      setCurrentProgress(0)
                    }}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${Math.min(100, Math.max(0, fillPercent))}%` },
                      ]}
                    />
                  </TouchableOpacity>
                )
              })}
            </View>
          ) : null}

          <View style={styles.viewerHeader}>
            <View style={styles.viewerSenderRow}>
              <PersonAvatar
                jid={currentEntry.senderJid}
                name={currentEntry.senderName}
                deviceId={deviceId}
                size={36}
              />
              <View style={styles.viewerSenderText}>
                <Text style={styles.viewerSenderName} numberOfLines={1}>
                  {currentEntry.senderName}
                </Text>
                <Text style={styles.viewerTime} numberOfLines={1}>
                  {headerTimeLabel}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.closeViewerBtn}
              onPress={onClose}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Close status viewer"
            >
              <Text style={styles.closeViewerGlyph}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.viewerStage}>
            <TouchableOpacity
              style={[styles.navArrowBtn, !canPrev && styles.navArrowDisabled]}
              disabled={!canPrev}
              onPress={handlePrev}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Previous status"
            >
              <Text style={styles.navArrowGlyph}>‹</Text>
            </TouchableOpacity>

            <View style={styles.stageCenter}>
              {broadcastQuery.isLoading && !currentMessage ? (
                <ActivityIndicator size="large" color="#25d366" />
              ) : !currentMessage ? (
                <Text style={styles.mutedCaption}>No status updates found.</Text>
              ) : hasMedia ? (
                <>
                  <View style={styles.mediaFrame}>
                    <StatusMediaStage
                      message={currentMessage}
                      deviceId={deviceId}
                      onMediaProgress={setCurrentProgress}
                      onMediaEnded={handleNext}
                    />
                  </View>
                  {textContent ? (
                    <View style={styles.captionBox}>
                      <FormattedText text={textContent} />
                    </View>
                  ) : null}
                </>
              ) : (
                <View
                  style={[
                    styles.textStatusCard,
                    { backgroundColor: statusTextBgFor(currentMessage.id || currentEntry.senderJid) },
                  ]}
                >
                  {textContent ? (
                    <FormattedText text={textContent} />
                  ) : (
                    <Text style={styles.mutedCaption}>Status update</Text>
                  )}
                </View>
              )}
            </View>

            <TouchableOpacity
              style={[styles.navArrowBtn, !canNext && styles.navArrowDisabled]}
              disabled={!canNext}
              onPress={handleNext}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Next status"
            >
              <Text style={styles.navArrowGlyph}>›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.replyBar}>
            <TextInput
              style={styles.replyInput}
              placeholder={`Reply to ${currentEntry.senderName}...`}
              placeholderTextColor="#8696a0"
              value={draft}
              onChangeText={setDraft}
              returnKeyType="send"
              onSubmitEditing={onReply}
            />
            <TouchableOpacity
              style={[
                styles.sendBtn,
                draft.trim().length > 0 && !sendMutation.isPending && styles.sendBtnReady,
              ]}
              disabled={sendMutation.isPending || !draft.trim()}
              onPress={onReply}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Send reply"
            >
              {sendMutation.isPending ? (
                <ActivityIndicator size="small" color="#111b21" />
              ) : (
                <Text
                  style={[
                    styles.sendGlyph,
                    draft.trim().length > 0 && styles.sendGlyphReady,
                  ]}
                >
                  ➤
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

export function BroadcastStatusSection({
  deviceId,
  onSelectStatus,
}: {
  deviceId: string
  onSelectStatus?: (entry: StatusEntry) => void
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const [selectedStatusJid, setSelectedStatusJid] = useState<string | null>(null)
  const [showAllStatuses, setShowAllStatuses] = useState(false)

  useEffect(() => {
    setShowAllStatuses(false)
    setSelectedStatusJid(null)
    return () => {
      setShowAllStatuses(false)
    }
  }, [deviceId])

  const chatsQuery = useQuery({
    queryKey: chatListQueryKey(deviceId, FULL_LIST_FILTERS, connectionId),
    queryFn: trackedQueryFn(connectionId, () => listChats({ limit: 150, offset: 0 }, deviceId)),
    enabled: Boolean(deviceId) && connectionId !== null,
    placeholderData: connectionPlaceholder<Awaited<ReturnType<typeof listChats>>>(connectionId),
  })

  const statusMessagesQuery = useQuery({
    queryKey: chatMessagesQueryKey(deviceId, STATUS_BROADCAST_JID, MESSAGE_FILTERS, connectionId),
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(STATUS_BROADCAST_JID, { limit: STATUS_FETCH_LIMIT, offset: 0 }, deviceId),
    ),
    enabled: Boolean(deviceId) && connectionId !== null,
    refetchInterval: connectionId !== null ? STATUS_POLL_MS : false,
    placeholderData: connectionPlaceholder<Awaited<ReturnType<typeof getChatMessages>>>(connectionId),
  })

  const allItems = chatsQuery.data?.data ?? []

  const statusEntries = useMemo<StatusEntry[]>(() => {
    const rawMessages = [...(statusMessagesQuery.data?.data ?? [])].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    )

    if (rawMessages.length > 0) {
      const grouped = new Map<string, StatusEntry>()
      for (const msg of rawMessages) {
        const senderJid = extractSenderJid(msg)
        const key = senderJid.toLowerCase()
        const senderName =
          senderDisplayName(msg) || senderJid.split('@')[0] || 'Status Update'

        const existing = grouped.get(key)
        if (!existing) {
          grouped.set(key, {
            id: `${key}:${msg.id}`,
            senderJid,
            senderName,
            timestamp: msg.timestamp,
            chat: {
              jid: senderJid,
              name: senderName,
              last_message_time: msg.timestamp,
            } as ChatInfo,
            messages: [msg],
          })
        } else {
          existing.messages.push(msg)
        }
      }
      return Array.from(grouped.values())
    }

    return allItems
      .filter((chat) => isStatusBroadcast(chat.jid))
      .map((chat) => ({
        id: chat.jid,
        senderJid: chat.jid,
        senderName: chatDisplayName(chat) || 'Status',
        timestamp: chat.last_message_time,
        chat,
        messages: [],
      }))
  }, [allItems, statusMessagesQuery.data?.data])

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
    () => (showAllStatuses ? statusEntries : statusEntries.slice(0, INITIAL_STATUS_VISIBLE)),
    [statusEntries, showAllStatuses],
  )

  return (
    <View style={styles.sectionRoot}>
      <Text style={styles.sectionLabel}>Status</Text>

      {chatsQuery.isLoading || statusMessagesQuery.isLoading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color="#25d366" />
        </View>
      ) : statusEntries.length === 0 ? (
        <Text style={styles.emptyText}>No status@broadcast updates yet.</Text>
      ) : (
        <>
          {visibleStatusEntries.map((entry) => {
            const isSelected =
              activeStatusEntry?.senderJid.toLowerCase() === entry.senderJid.toLowerCase()
            return (
              <TouchableOpacity
                key={entry.id}
                style={[styles.statusItem, isSelected && styles.statusItemActive]}
                onPress={() => {
                  setSelectedStatusJid(entry.senderJid)
                  onSelectStatus?.(entry)
                }}
                activeOpacity={0.75}
              >
                <PersonAvatar
                  jid={entry.senderJid}
                  name={entry.senderName}
                  deviceId={deviceId}
                  size={42}
                />
                <View style={styles.statusMeta}>
                  <Text style={styles.statusName} numberOfLines={1}>
                    {entry.senderName}
                  </Text>
                  <Text style={styles.statusTime} numberOfLines={1}>
                    {formatStatusTime(entry.timestamp, false)}
                  </Text>
                </View>
              </TouchableOpacity>
            )
          })}

          {hasExtraStatuses ? (
            <TouchableOpacity
              style={styles.toggleMoreBtn}
              onPress={() => setShowAllStatuses((prev) => !prev)}
              activeOpacity={0.75}
            >
              <Text style={styles.toggleMoreText}>
                {showAllStatuses ? 'View less' : `View ${extraStatusCount} more`}
              </Text>
            </TouchableOpacity>
          ) : null}
        </>
      )}

      {activeStatusEntry ? (
        <StatusViewerModal
          key={`${deviceId}:${activeStatusEntry.senderJid}`}
          statusEntries={statusEntries}
          initialSenderJid={activeStatusEntry.senderJid}
          deviceId={deviceId}
          onClose={() => setSelectedStatusJid(null)}
          onChangeSender={(nextJid) => setSelectedStatusJid(nextJid)}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  sectionRoot: {
    flexDirection: 'column',
    gap: 4,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: '#8696a0',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  loadingRow: {
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 12,
    color: '#8696a0',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  statusItemActive: {
    backgroundColor: '#202c33',
  },
  statusMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  statusName: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#e9edef',
  },
  statusTime: {
    fontSize: 12,
    color: '#8696a0',
  },
  toggleMoreBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  toggleMoreText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#25d366',
  },
  avatarCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    fontWeight: '700',
  },
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.92)',
    justifyContent: 'center',
    padding: 10,
  },
  viewerSheet: {
    flex: 1,
    maxHeight: '94%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    overflow: 'hidden',
  },
  progressRow: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#0b141a',
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  progressTrack: {
    flex: 1,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#25d366',
  },
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0b141a',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  viewerSenderRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  viewerSenderText: {
    flex: 1,
    gap: 1,
  },
  viewerSenderName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e9edef',
  },
  viewerTime: {
    fontSize: 12,
    color: '#8696a0',
  },
  closeViewerBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeViewerGlyph: {
    fontSize: 15,
    fontWeight: '600',
    color: '#e9edef',
  },
  viewerStage: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0b141a',
    paddingHorizontal: 6,
    paddingVertical: 8,
    gap: 6,
  },
  navArrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(32, 44, 51, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navArrowDisabled: {
    opacity: 0.2,
  },
  navArrowGlyph: {
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '600',
    color: '#e9edef',
  },
  stageCenter: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
  },
  mutedCaption: {
    fontSize: 12.5,
    color: '#8696a0',
    textAlign: 'center',
  },
  errorText: {
    fontSize: 12.5,
    color: '#f15c6d',
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  mediaFrame: {
    flex: 1,
    width: '100%',
    borderRadius: 12,
    backgroundColor: '#000000',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  mediaFallbackBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 16,
  },
  mediaTypeBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: '#25d366',
    textTransform: 'uppercase',
  },
  mediaFileName: {
    fontSize: 13.5,
    color: '#e9edef',
    textAlign: 'center',
  },
  mediaActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  openExternalBtn: {
    borderRadius: 8,
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#2a3942',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  openExternalBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#25d366',
  },
  nextItemBtn: {
    borderRadius: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  nextItemBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0b141a',
  },
  captionBox: {
    width: '100%',
    borderRadius: 12,
    backgroundColor: '#202c33',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  textStatusCard: {
    flex: 1,
    width: '100%',
    minHeight: 240,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#111b21',
    borderTopWidth: 1,
    borderTopColor: '#222e35',
    padding: 10,
  },
  replyInput: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#202c33',
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#e9edef',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2a3942',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnReady: {
    backgroundColor: '#25d366',
  },
  sendGlyph: {
    fontSize: 15,
    color: '#8696a0',
  },
  sendGlyphReady: {
    color: '#0b141a',
    fontWeight: '700',
  },
})
