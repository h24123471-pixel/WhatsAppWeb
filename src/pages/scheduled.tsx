import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { keepPreviousData, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  Search,
  XCircle,
} from 'lucide-react'
import {
  listSchedules,
  pauseSchedule,
  resumeSchedule,
  cancelSchedule,
  type ScheduledSend,
  type ScheduleStatus,
} from '@/api/schedule'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { DeviceGuard, useSelectedDevice } from '@/hooks/use-device-guard'
import { useActionMutation } from '@/hooks/use-action-mutation'
import { toApiError } from '@/lib/api-error'
import { formatDate } from '@/lib/format'
import { usePrivateQuery } from '@/lib/private-query'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 25

// ============================================================================
// UKUBWA WA MAANDISHI (FONT SIZE SCALE) — Badilisha namba hizi unavyotaka
// ============================================================================
const PAGE_TITLE_TEXT = 'text-[27px]' // Ukubwa wa kichwa kikuu (Scheduled)
const PAGE_SUBTITLE_TEXT = 'text-[18px]' // Ukubwa wa maelezo chini ya kichwa
const ITEM_TITLE_TEXT = 'text-[21px]' // Ukubwa wa namba ya mpokeaji / aina ya ujumbe
const ITEM_DESC_TEXT = 'text-[18px]' // Ukubwa wa muhtasari wa ujumbe
const DETAIL_LABEL_TEXT = 'text-[18px]' // Ukubwa wa tarehe, marudio, na filters
const DETAIL_VALUE_TEXT = 'text-[18px]' // Ukubwa wa inputs na status badges

const STATUS_FILTERS: { value: ScheduleStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'running', label: 'Running' },
  { value: 'paused', label: 'Paused' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
]

const MESSAGE_TYPES: { value: string; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'image', label: 'Image' },
  { value: 'video', label: 'Video' },
  { value: 'audio', label: 'Audio' },
  { value: 'file', label: 'File' },
  { value: 'sticker', label: 'Sticker' },
  { value: 'contact', label: 'Contact' },
  { value: 'link', label: 'Link' },
  { value: 'location', label: 'Location' },
  { value: 'poll', label: 'Poll' },
  { value: 'forward', label: 'Forward' },
]

type ScheduleAction = 'pause' | 'resume' | 'cancel'

function getStatusBadgeStyle(status: ScheduledSend['status']) {
  switch (status) {
    case 'active':
    case 'running':
      return 'bg-[#25d366]/15 text-[#25d366] border-[#25d366]/30'
    case 'completed':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
    case 'paused':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30'
    case 'failed':
      return 'bg-red-500/15 text-red-400 border-red-500/30'
    default:
      return 'bg-white/10 text-[#9aa0a6] border-white/10'
  }
}

function ScheduleItemRow({
  item,
  busy,
  run,
}: {
  item: ScheduledSend
  busy: boolean
  run: (action: ScheduleAction, id: string) => void
}) {
  const canCancel = item.status === 'active' || item.status === 'paused' || item.status === 'failed'

  return (
    <div className="flex flex-col gap-2.5 border-b border-white/10 px-4 py-4 transition-colors hover:bg-white/[0.03] sm:px-5">
      {/* Top line: Recipient & Status */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className={cn('truncate font-medium text-white', ITEM_TITLE_TEXT)} title={item.phone}>
            {item.phone}
          </div>
          <div className={cn('mt-0.5 capitalize text-[#25d366]', DETAIL_LABEL_TEXT)}>
            {item.message_type}
          </div>
        </div>

        <span
          className={cn(
            'shrink-0 rounded-full border px-3 py-0.5 font-medium capitalize',
            DETAIL_VALUE_TEXT,
            getStatusBadgeStyle(item.status),
          )}
        >
          {item.status}
        </span>
      </div>

      {/* Message summary */}
      <p className={cn('line-clamp-2 text-[#e4e6eb]', ITEM_DESC_TEXT)}>
        {item.summary || 'Scheduled message'}
      </p>

      {item.last_error && (
        <p className={cn('text-red-400', DETAIL_LABEL_TEXT)} title={item.last_error}>
          {item.last_error}
        </p>
      )}

      {/* Meta details: Next run, Recurrence, Sent count */}
      <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-[#9aa0a6]', DETAIL_LABEL_TEXT)}>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="size-4 shrink-0 text-[#25d366]" />
          <span>{item.next_run_at ? formatDate(item.next_run_at) : 'No next run'}</span>
        </span>

        <span className="inline-flex items-center gap-1.5">
          <Repeat className="size-4 shrink-0" />
          <span className="capitalize">
            {item.recurrence}
            {item.timezone ? ` (${item.timezone})` : ''}
          </span>
        </span>

        <span>
          Sent: {item.occurrence_count}
          {item.occurrence_limit ? `/${item.occurrence_limit}` : ''}
        </span>

        {item.attempts > 0 && <span className="text-amber-300">{item.attempts} attempts</span>}
      </div>

      {/* Actions */}
      {(item.status === 'paused' || item.status === 'active' || canCancel) && (
        <div className="mt-1 flex flex-wrap items-center gap-2 pt-1">
          {item.status === 'paused' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => run('resume', item.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full bg-[#25d366] px-4 py-1.5 font-medium text-[#0b141a] transition hover:bg-[#2ee573] disabled:opacity-50',
                DETAIL_LABEL_TEXT,
              )}
            >
              <Play className="size-4" />
              <span>Resume</span>
            </button>
          )}

          {item.status === 'active' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => run('pause', item.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 font-medium text-white transition hover:bg-white/10 disabled:opacity-50',
                DETAIL_LABEL_TEXT,
              )}
            >
              <Pause className="size-4 text-amber-300" />
              <span>Pause</span>
            </button>
          )}

          {canCancel && (
            <button
              type="button"
              disabled={busy}
              onClick={() => run('cancel', item.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-4 py-1.5 font-medium text-red-400 transition hover:bg-red-500/20 disabled:opacity-50',
                DETAIL_LABEL_TEXT,
              )}
            >
              <XCircle className="size-4" />
              <span>Cancel</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function ScheduleListView({ device }: { device: string }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<ScheduleStatus | 'all'>('all')
  const [search, setSearch] = useState('')
  const [messageType, setMessageType] = useState('all')
  const [offset, setOffset] = useState(0)

  const query = usePrivateQuery({
    queryKey: ['schedules', device, status, search, messageType, offset],
    queryFn: () =>
      listSchedules({
        status: status === 'all' ? undefined : status,
        search: search || undefined,
        message_type: messageType === 'all' ? undefined : messageType,
        limit: PAGE_SIZE,
        offset,
      }),
    enabled: Boolean(device),
    refetchInterval: 10_000,
    placeholderData: keepPreviousData,
  })

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['schedules', device] })

  const pause = useActionMutation(pauseSchedule, { successMessage: 'Schedule paused' })
  const resume = useActionMutation(resumeSchedule, { successMessage: 'Schedule resumed' })
  const cancel = useActionMutation(cancelSchedule, { successMessage: 'Schedule cancelled' })

  const pendingId = pause.isPending
    ? pause.variables
    : resume.isPending
      ? resume.variables
      : cancel.isPending
        ? cancel.variables
        : undefined

  const run = (action: ScheduleAction, id: string) => {
    const options = { onSettled: refresh }
    if (action === 'pause') pause.mutate(id, options)
    else if (action === 'resume') resume.mutate(id, options)
    else if (window.confirm('Cancel this schedule?')) cancel.mutate(id, options)
  }

  const rows = query.data?.data ?? []
  const total = query.data?.pagination.total ?? 0

  return (
    <div className="min-h-screen w-full bg-[#0e0e10] text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col py-3 sm:py-5">
        {/* Top Bar */}
        <header className="mb-3 flex items-center justify-between gap-3 px-3 sm:px-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Back"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#e4e6eb] transition-colors hover:bg-white/10"
            >
              <ArrowLeft className="size-5" />
            </button>
            <div>
              <h1 className={cn('font-semibold leading-tight text-white', PAGE_TITLE_TEXT)}>
                Scheduled
              </h1>
              <p className={cn('text-[#9aa0a6]', PAGE_SUBTITLE_TEXT)}>
                Delayed & recurring messages
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={refresh}
            aria-label="Refresh schedules"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#9aa0a6] transition-colors hover:bg-white/10 hover:text-white"
          >
            <RefreshCw className={cn('size-5', query.isFetching && 'animate-spin text-[#25d366]')} />
          </button>
        </header>

        {/* Status Filter Pills */}
        <div className="mb-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:px-5">
          {STATUS_FILTERS.map((filter) => {
            const active = status === filter.value
            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => {
                  setStatus(filter.value)
                  setOffset(0)
                }}
                className={cn(
                  'shrink-0 rounded-full px-4 py-1.5 font-medium transition-colors',
                  DETAIL_LABEL_TEXT,
                  active
                    ? 'bg-[#25d366] text-[#0b141a]'
                    : 'bg-[#1c1c1f] text-[#9aa0a6] hover:bg-white/10 hover:text-white',
                )}
              >
                {filter.label}
              </button>
            )
          })}
        </div>

        {/* Search & Message Type Filter */}
        <div className="mb-3 flex flex-col gap-2.5 px-4 sm:flex-row sm:px-5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#9aa0a6]" />
            <input
              type="text"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setOffset(0)
              }}
              placeholder="Search recipient or message"
              className={cn(
                'h-11 w-full rounded-full border border-white/10 bg-[#1c1c1f] pr-4 pl-10 text-white placeholder-[#9aa0a6] focus:border-[#25d366] focus:outline-none',
                DETAIL_VALUE_TEXT,
              )}
            />
          </div>

          <Select
            value={messageType}
            onValueChange={(value) => {
              setMessageType(value)
              setOffset(0)
            }}
          >
            <SelectTrigger
              aria-label="Message type"
              className={cn(
                'h-11 w-full rounded-full border-white/10 bg-[#1c1c1f] px-4 text-white sm:w-44',
                DETAIL_VALUE_TEXT,
              )}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-[#1c1c1f] text-white">
              <SelectItem value="all">All types</SelectItem>
              {MESSAGE_TYPES.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  {type.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Error */}
        {query.error && (
          <div className={cn('mx-4 mb-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-red-400 sm:mx-5', ITEM_DESC_TEXT)}>
            {toApiError(query.error).message}
          </div>
        )}

        {/* Loading */}
        {query.isLoading && (
          <div className="flex flex-col gap-3 px-4 sm:px-5">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-24 w-full rounded-2xl bg-[#1c1c1f]" />
            ))}
          </div>
        )}

        {/* Empty State */}
        {query.data && rows.length === 0 && (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#1c1c1f] text-[#25d366]">
              <CalendarClock className="size-7" />
            </div>
            <div className={cn('font-medium text-white', ITEM_TITLE_TEXT)}>No schedules</div>
            <p className={cn('mt-1 max-w-md text-[#9aa0a6]', ITEM_DESC_TEXT)}>
              {status === 'all' && messageType === 'all' && !search
                ? 'Use Send later from a message form to create one.'
                : 'Nothing matches these filters. Widen the search, status, or type.'}
            </p>
          </div>
        )}

        {/* Schedule List */}
        {rows.length > 0 && (
          <div className="border-t border-white/10">
            {rows.map((item) => (
              <ScheduleItemRow key={item.id} item={item} busy={pendingId === item.id} run={run} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {(total > PAGE_SIZE || offset > 0) && (
          <div className="mt-4 flex items-center justify-between gap-2 px-4 sm:px-5">
            <p className={cn('text-[#9aa0a6]', DETAIL_LABEL_TEXT)}>
              {offset + 1}–{offset + rows.length} of {total}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#1c1c1f] px-4 py-1.5 font-medium text-white transition hover:bg-white/10 disabled:opacity-40',
                  DETAIL_LABEL_TEXT,
                )}
              >
                <ChevronLeft className="size-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => setOffset(offset + PAGE_SIZE)}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#1c1c1f] px-4 py-1.5 font-medium text-white transition hover:bg-white/10 disabled:opacity-40',
                  DETAIL_LABEL_TEXT,
                )}
              >
                <span>Next</span>
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function ScheduledPage() {
  const device = useSelectedDevice()
  if (!device) {
    return (
      <div className="min-h-screen w-full bg-[#0e0e10] px-4 py-6 text-white">
        <div className="mx-auto max-w-2xl">
          <DeviceGuard />
        </div>
      </div>
    )
  }
  return <ScheduleListView key={device} device={device} />
}
