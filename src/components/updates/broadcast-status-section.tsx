import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Loader2, Send, X } from 'lucide-react'
import { getChatMessages, listChats, type ChatInfo, type MessageInfo } from '@/api/chat'
import { downloadMedia } from '@/api/message'
import { sendText } from '@/api/send'
import { getUserAvatar } from '@/api/user'
import { chatListQueryKey, chatMessagesQueryKey, messageMediaQueryKey } from '@/features/chat/device-scope'
import { chatDisplayName, senderDisplayName } from '@/features/chat/display-name'
import { FormattedText } from '@/features/chat/formatted-text'
import { useAppInfo } from '@/hooks/use-app-info'
import { useActionMutation } from '@/hooks/use-action-mutation'
import { toApiError } from '@/lib/api-error'
import { isZeroTime } from '@/lib/format'
import { connectionPlaceholder, trackedQueryFn } from '@/lib/private-query'
import { rerootServerUrl } from '@/lib/url'
import { cn } from '@/lib/utils'
import { useConnection } from '@/stores/connection'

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
  'from-[#1f3a2d] via-[#172a22] to-[#111b21]',
  'from-[#2c1e38] via-[#201629] to-[#111b21]',
  'from-[#3b2914] via-[#291d0f] to-[#111b21]',
  'from-[#172c3d] via-[#101f2b] to-[#111b21]',
]

export type StatusEntry = {
  id: string
  senderJid: string
  senderName: string
  timestamp: string
  chat: ChatInfo
  messages: MessageInfo[]
}

function avatarStyleFor(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  const item = AVATAR_PALETTE[hash % AVATAR_PALETTE.length]
  return { backgroundColor: item.bg, color: item.color }
}

function statusTextBgFor(seed: string) {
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
  className,
}: {
  jid: string
  name: string
  deviceId: string
  className?: string
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const initial = name.slice(0, 1).toUpperCase() || 'S'
  const canLookup = connectionId !== null && Boolean(jid) && !isStatusBroadcast(jid)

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
    <span
      className={cn('wa-avatar overflow-hidden', className)}
      style={avatarStyleFor(jid || name)}
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
      ) : (
        initial
      )}
    </span>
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
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#9aa0a6]">
        <Loader2 className="size-7 animate-spin text-[#25d366]" />
        <span className="text-xs">Loading {message.media_type || 'media'}...</span>
      </div>
    )
  }

  if (query.isError || !query.data) {
    return (
      <p className="px-4 text-center text-xs text-red-400">
        {query.error ? toApiError(query.error).message : 'Failed to load media'}
      </p>
    )
  }

  const src = rerootServerUrl(baseUrl ?? '', query.data.file_path, info?.base_path ?? '')
  const type = (message.media_type || '').toLowerCase()

  if (type.includes('image')) {
    return (
      <img
        key={message.id || src}
        src={src}
        alt={query.data.filename || message.content || 'Status image'}
        onLoad={() => onMediaProgress?.(100)}
        className="h-full max-h-full w-full max-w-full rounded-xl bg-black object-contain"
      />
    )
  }

  if (type.includes('video')) {
    return (
      <video
        key={message.id || src}
        src={src}
        controls
        autoPlay
        playsInline
        onLoadedMetadata={(e) => {
          const el = e.currentTarget
          if (el.duration > 0) {
            onMediaProgress?.(Math.min(100, Math.max(0, (el.currentTime / el.duration) * 100)))
          } else {
            onMediaProgress?.(0)
          }
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget
          if (el.duration > 0) {
            onMediaProgress?.(Math.min(100, Math.max(0, (el.currentTime / el.duration) * 100)))
          }
        }}
        onEnded={() => {
          onMediaProgress?.(100)
          onMediaEnded?.()
        }}
        className="h-full max-h-full w-full max-w-full rounded-xl bg-black object-contain"
      />
    )
  }

  if (type.includes('audio')) {
    return (
      <audio
        key={message.id || src}
        src={src}
        controls
        autoPlay
        onTimeUpdate={(e) => {
          const el = e.currentTarget
          if (el.duration > 0) {
            onMediaProgress?.(Math.min(100, Math.max(0, (el.currentTime / el.duration) * 100)))
          }
        }}
        onEnded={() => {
          onMediaProgress?.(100)
          onMediaEnded?.()
        }}
        className="w-full max-w-md"
      />
    )
  }

  return (
    <a
      href={src}
      target="_blank"
      rel="noreferrer"
      className="rounded-xl bg-[#202c33] px-4 py-2.5 text-sm text-[#25d366] underline"
    >
      {query.data.filename || 'Open attachment'}
    </a>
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

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      } else if (event.key === 'ArrowRight') {
        handleNext()
      } else if (event.key === 'ArrowLeft') {
        handlePrev()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleNext, handlePrev, onClose])

  if (!currentEntry || typeof document === 'undefined') return null

  const canPrev = activeIndex > 0 || senderIndex > 0
  const canNext =
    activeIndex < items.length - 1 || (senderIndex >= 0 && senderIndex < statusEntries.length - 1)

  const replyTargetJid = isStatusBroadcast(currentEntry.senderJid)
    ? STATUS_BROADCAST_JID
    : currentEntry.senderJid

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

  const onReply = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed || sendMutation.isPending) return
    sendMutation.mutate(trimmed)
  }

  const textContent = currentMessage?.content?.trim() || ''
  const headerTimeLabel =
    formatStatusTime(currentMessage?.timestamp || currentEntry.timestamp, true) || 'Just now'

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${currentEntry.senderName} status viewer`}
      onClick={onClose}
      className="wa-status-modal-backdrop fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 p-2 backdrop-blur-sm sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[92vh] max-h-[900px] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111b21] shadow-2xl"
      >
        {items.length > 1 && (
          <div className="flex gap-1.5 bg-[#0b141a] px-3 pt-3">
            {items.map((msg, idx) => {
              const fillPercent =
                idx < activeIndex ? 100 : idx === activeIndex ? currentProgress : 0

              return (
                <button
                  key={msg.id || idx}
                  type="button"
                  onClick={() => {
                    setActiveIndex(idx)
                    setCurrentProgress(0)
                  }}
                  aria-label={`Status ${idx + 1} of ${items.length}`}
                  className="h-1 flex-1 overflow-hidden rounded-full bg-white/20"
                >
                  <span
                    style={{ width: `${Math.min(100, Math.max(0, fillPercent))}%` }}
                    className="block h-full bg-[#25d366] transition-[width] duration-150"
                  />
                </button>
              )
            })}
          </div>
        )}

        <div className="flex items-center justify-between border-b border-white/10 bg-[#0b141a] px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <PersonAvatar
              jid={currentEntry.senderJid}
              name={currentEntry.senderName}
              deviceId={deviceId}
              className="h-9 w-9 text-sm"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-white">
                {currentEntry.senderName}
              </div>
              <div className="truncate text-xs text-[#9aa0a6]">{headerTimeLabel}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close status viewer"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#9aa0a6] hover:bg-white/10 hover:text-white"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="relative flex flex-1 items-center justify-between overflow-hidden bg-[#0b141a] px-2 py-2 sm:px-3">
          <button
            type="button"
            disabled={!canPrev}
            onClick={handlePrev}
            aria-label="Previous status"
            className={cn(
              'z-20 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/60 text-white transition',
              canPrev ? 'hover:bg-black/85' : 'pointer-events-none opacity-20',
            )}
          >
            <ChevronLeft className="size-5" />
          </button>

          <div className="flex h-full w-full flex-1 flex-col items-center justify-center gap-2 overflow-hidden px-1 sm:px-2">
            {broadcastQuery.isLoading && !currentMessage ? (
              <Loader2 className="size-7 animate-spin text-[#25d366]" />
            ) : !currentMessage ? (
              <p className="text-center text-sm text-[#9aa0a6]">No status updates found.</p>
            ) : hasMedia ? (
              <>
                <div className="flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden rounded-xl bg-black">
                  <StatusMediaStage
                    message={currentMessage}
                    deviceId={deviceId}
                    onMediaProgress={setCurrentProgress}
                    onMediaEnded={handleNext}
                  />
                </div>
                {textContent && (
                  <div className="w-full shrink-0 rounded-xl bg-[#202c33]/95 px-4 py-2 text-center text-sm text-white">
                    <FormattedText text={textContent} />
                  </div>
                )}
              </>
            ) : (
              <div
                className={cn(
                  'flex h-full min-h-[260px] w-full items-center justify-center rounded-2xl bg-gradient-to-br p-6 text-center text-xl font-medium text-white shadow-inner sm:text-2xl',
                  statusTextBgFor(currentMessage.id || currentEntry.senderJid),
                )}
              >
                {textContent ? (
                  <FormattedText text={textContent} />
                ) : (
                  <span className="text-sm text-[#9aa0a6]">Status update</span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!canNext}
            onClick={handleNext}
            aria-label="Next status"
            className={cn(
              'z-20 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/60 text-white transition',
              canNext ? 'hover:bg-black/85' : 'pointer-events-none opacity-20',
            )}
          >
            <ChevronRight className="size-5" />
          </button>
        </div>

        <form onSubmit={onReply} className="border-t border-white/10 bg-[#111b21] p-3">
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder={`Reply to ${currentEntry.senderName}...`}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="h-10 flex-1 rounded-full bg-[#202c33] px-4 text-sm text-white placeholder-[#9aa0a6] focus:outline-none focus:ring-1 focus:ring-[#25d366]"
            />
            <button
              type="submit"
              disabled={sendMutation.isPending || !draft.trim()}
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#2a3942] text-[#9aa0a6] transition',
                draft.trim().length > 0 && 'bg-[#00a884] text-[#111b21] hover:bg-[#06cf9c]',
              )}
            >
              {sendMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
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
    <div>
      <div className="wa-section-label">Status</div>
      {chatsQuery.isLoading || statusMessagesQuery.isLoading ? (
        <div className="flex justify-center p-4">
          <Loader2 className="size-5 animate-spin text-[#25d366]" />
        </div>
      ) : statusEntries.length === 0 ? (
        <p className="px-3 py-2 text-xs text-[#9aa0a6]">No status@broadcast updates yet.</p>
      ) : (
        <>
          {visibleStatusEntries.map((entry) => {
            const isSelected =
              activeStatusEntry?.senderJid.toLowerCase() === entry.senderJid.toLowerCase()
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  setSelectedStatusJid(entry.senderJid)
                  onSelectStatus?.(entry)
                }}
                className={cn('wa-chat-item', isSelected && 'active')}
              >
                <PersonAvatar
                  jid={entry.senderJid}
                  name={entry.senderName}
                  deviceId={deviceId}
                />
                <span className="wa-chat-info">
                  <span className="wa-chat-top">
                    <span className="wa-chat-name">{entry.senderName}</span>
                  </span>
                  <span className="wa-chat-preview">
                    {formatStatusTime(entry.timestamp, false)}
                  </span>
                </span>
              </button>
            )
          })}

          {hasExtraStatuses && (
            <button
              type="button"
              onClick={() => setShowAllStatuses((prev) => !prev)}
              className="mt-1 px-3 py-1.5 text-left text-xs text-[#9aa0a6] hover:text-white"
            >
              {showAllStatuses ? 'View less' : `View ${extraStatusCount} more`}
            </button>
          )}
        </>
      )}

      {activeStatusEntry && (
        <StatusViewerModal
          key={`${deviceId}:${activeStatusEntry.senderJid}`}
          statusEntries={statusEntries}
          initialSenderJid={activeStatusEntry.senderJid}
          deviceId={deviceId}
          onClose={() => setSelectedStatusJid(null)}
          onChangeSender={(nextJid) => setSelectedStatusJid(nextJid)}
        />
      )}
    </div>
  )
}
