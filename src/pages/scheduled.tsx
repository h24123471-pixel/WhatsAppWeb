import { useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { keepPreviousData, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  RefreshCw,
  Search,
  X,
} from 'lucide-react-native'
import type { AppRoute } from '../app'
import {
  listSchedules,
  pauseSchedule,
  resumeSchedule,
  cancelSchedule,
  type ScheduledSend,
  type ScheduleStatus,
} from '../api/schedule'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'
import { useActionMutation } from '../hooks/use-action-mutation'
import { toApiError } from '../lib/api-error'
import { formatDate } from '../lib/format'
import { usePrivateQuery } from '../lib/private-query'

const PAGE_SIZE = 25

// ============================================================================
// UKUBWA WA MAANDISHI (FONT SIZE SCALE) — Badilisha namba hizi unavyotaka
// ============================================================================
const PAGE_TITLE_TEXT = 24
const PAGE_SUBTITLE_TEXT = 14
const ITEM_TITLE_TEXT = 18
const ITEM_DESC_TEXT = 15
const DETAIL_LABEL_TEXT = 13.5
const DETAIL_VALUE_TEXT = 14.5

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
  { value: 'all', label: 'All types' },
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

function getStatusColors(status: ScheduledSend['status']) {
  switch (status) {
    case 'active':
    case 'running':
      return {
        bg: 'rgba(37, 211, 102, 0.16)',
        border: 'rgba(37, 211, 102, 0.35)',
        text: '#25d366',
      }
    case 'completed':
      return {
        bg: 'rgba(16, 185, 129, 0.16)',
        border: 'rgba(16, 185, 129, 0.35)',
        text: '#6ee7b7',
      }
    case 'paused':
      return {
        bg: 'rgba(245, 158, 11, 0.16)',
        border: 'rgba(245, 158, 11, 0.35)',
        text: '#fcd34d',
      }
    case 'failed':
      return {
        bg: 'rgba(241, 92, 109, 0.16)',
        border: 'rgba(241, 92, 109, 0.35)',
        text: '#f15c6d',
      }
    default:
      return {
        bg: '#202c33',
        border: '#2a3942',
        text: '#8696a0',
      }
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
  const badgeColors = getStatusColors(item.status)

  return (
    <View style={styles.itemCard}>
      {/* Top line: Recipient & Status */}
      <View style={styles.itemTopRow}>
        <View style={styles.itemTitleCol}>
          <Text style={styles.itemTitle} numberOfLines={1}>
            {item.phone}
          </Text>
          <Text style={styles.itemTypeText} numberOfLines={1}>
            {item.message_type}
          </Text>
        </View>

        <View
          style={[
            styles.statusBadge,
            { backgroundColor: badgeColors.bg, borderColor: badgeColors.border },
          ]}
        >
          <Text style={[styles.statusBadgeText, { color: badgeColors.text }]}>
            {item.status}
          </Text>
        </View>
      </View>

      {/* Message summary */}
      <Text style={styles.itemSummary} numberOfLines={2}>
        {item.summary || 'Scheduled message'}
      </Text>

      {item.last_error ? (
        <Text style={styles.errorLine} numberOfLines={2}>
          {item.last_error}
        </Text>
      ) : null}

      {/* Meta details: Next run, Recurrence, Sent count */}
      <View style={styles.metaRow}>
        <View style={styles.metaChip}>
          <Clock size={14} color="#25d366" strokeWidth={2} />
          <Text style={styles.metaText}>
            {item.next_run_at ? formatDate(item.next_run_at) : 'No next run'}
          </Text>
        </View>

        <View style={styles.metaChip}>
          <RefreshCw size={13.5} color="#8696a0" strokeWidth={2} />
          <Text style={styles.metaText}>
            {item.recurrence}
            {item.timezone ? ` (${item.timezone})` : ''}
          </Text>
        </View>

        <Text style={styles.metaText}>
          Sent: {item.occurrence_count}
          {item.occurrence_limit ? `/${item.occurrence_limit}` : ''}
        </Text>

        {item.attempts > 0 ? (
          <Text style={styles.attemptsText}>{item.attempts} attempts</Text>
        ) : null}
      </View>

      {/* Actions */}
      {item.status === 'paused' || item.status === 'active' || canCancel ? (
        <View style={styles.actionRow}>
          {item.status === 'paused' ? (
            <TouchableOpacity
              style={[styles.resumeBtn, busy && styles.disabledBtn]}
              disabled={busy}
              onPress={() => run('resume', item.id)}
              activeOpacity={0.8}
            >
              <Play size={13} color="#0b141a" strokeWidth={2.4} />
              <Text style={styles.resumeBtnText}>Resume</Text>
            </TouchableOpacity>
          ) : null}

          {item.status === 'active' ? (
            <TouchableOpacity
              style={[styles.pauseBtn, busy && styles.disabledBtn]}
              disabled={busy}
              onPress={() => run('pause', item.id)}
              activeOpacity={0.75}
            >
              <Pause size={13} color="#fcd34d" strokeWidth={2.2} />
              <Text style={styles.pauseBtnText}>Pause</Text>
            </TouchableOpacity>
          ) : null}

          {canCancel ? (
            <TouchableOpacity
              style={[styles.cancelBtn, busy && styles.disabledBtn]}
              disabled={busy}
              onPress={() => run('cancel', item.id)}
              activeOpacity={0.75}
            >
              <X size={13.5} color="#f15c6d" strokeWidth={2.2} />
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

function ScheduleListView({
  device,
  onBack,
  onNavigate,
}: {
  device: string
  onBack?: () => void
  onNavigate?: (route: AppRoute) => void
}) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<ScheduleStatus | 'all'>('all')
  const [search, setSearch] = useState('')
  const [messageType, setMessageType] = useState('all')
  const [offset, setOffset] = useState(0)
  const [typeModalOpen, setTypeModalOpen] = useState(false)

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

  const handleBack = () => {
    if (onBack) {
      onBack()
      return
    }
    onNavigate?.('chats')
  }

  const run = (action: ScheduleAction, id: string) => {
    const options = { onSettled: refresh }
    if (action === 'pause') {
      pause.mutate(id, options)
    } else if (action === 'resume') {
      resume.mutate(id, options)
    } else {
      Alert.alert('Cancel schedule', 'Cancel this schedule?', [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Cancel schedule',
          style: 'destructive',
          onPress: () => cancel.mutate(id, options),
        },
      ])
    }
  }

  const rows = query.data?.data ?? []
  const total = query.data?.pagination.total ?? 0
  const selectedTypeLabel =
    MESSAGE_TYPES.find((item) => item.value === messageType)?.label ?? 'All types'

  return (
    <ScrollView
      style={styles.screenRoot}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.topLeft}>
          <TouchableOpacity
            style={styles.iconCircleBtn}
            onPress={handleBack}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <ArrowLeft size={19} color="#e9edef" strokeWidth={2} />
          </TouchableOpacity>
          <View style={styles.headerTextCol}>
            <Text style={styles.pageTitle} numberOfLines={1}>
              Scheduled
            </Text>
            <Text style={styles.pageSubtitle} numberOfLines={1}>
              Delayed & recurring messages
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.iconCircleBtn}
          onPress={refresh}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Refresh schedules"
        >
          {query.isFetching ? (
            <ActivityIndicator size="small" color="#25d366" />
          ) : (
            <RefreshCw size={18} color="#25d366" strokeWidth={2} />
          )}
        </TouchableOpacity>
      </View>

      {/* Status Filter Pills */}
      <View style={styles.filterStripWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterPillsRow}
        >
          {STATUS_FILTERS.map((filter) => {
            const active = status === filter.value
            return (
              <TouchableOpacity
                key={filter.value}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => {
                  setStatus(filter.value)
                  setOffset(0)
                }}
                activeOpacity={0.75}
              >
                <Text
                  style={[styles.filterPillText, active && styles.filterPillTextActive]}
                  numberOfLines={1}
                >
                  {filter.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </ScrollView>
      </View>

      {/* Search & Message Type Filter */}
      <View style={styles.controlsRow}>
        <View style={styles.searchBox}>
          <Search size={16} color="#8696a0" strokeWidth={2} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={(text) => {
              setSearch(text)
              setOffset(0)
            }}
            placeholder="Search recipient"
            placeholderTextColor="#8696a0"
            autoCorrect={false}
          />
        </View>

        <TouchableOpacity
          style={styles.typeSelectBtn}
          onPress={() => setTypeModalOpen(true)}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Message type"
        >
          <Text style={styles.typeSelectText} numberOfLines={1}>
            {selectedTypeLabel}
          </Text>
          <ChevronDown size={15} color="#8696a0" strokeWidth={2} />
        </TouchableOpacity>
      </View>

      <Modal
        visible={typeModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTypeModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setTypeModalOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Message type</Text>
            <ScrollView style={styles.modalScroll}>
              {MESSAGE_TYPES.map((type) => {
                const selected = type.value === messageType
                return (
                  <TouchableOpacity
                    key={type.value}
                    style={[styles.modalOption, selected && styles.modalOptionActive]}
                    onPress={() => {
                      setMessageType(type.value)
                      setOffset(0)
                      setTypeModalOpen(false)
                    }}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.modalOptionText, selected && styles.modalOptionTextActive]}>
                      {type.label}
                    </Text>
                    {selected ? <Check size={16} color="#25d366" strokeWidth={2.4} /> : null}
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Error */}
      {query.error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{toApiError(query.error).message}</Text>
        </View>
      ) : null}

      {/* Loading */}
      {query.isLoading ? (
        <View style={styles.skeletonStack}>
          {Array.from({ length: 5 }, (_, index) => (
            <View key={index} style={styles.skeletonCard} />
          ))}
        </View>
      ) : null}

      {/* Empty State */}
      {query.data && rows.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIconCircle}>
            <Calendar size={24} color="#8696a0" strokeWidth={2} />
          </View>
          <Text style={styles.emptyTitle}>No schedules</Text>
          <Text style={styles.emptyDesc}>
            {status === 'all' && messageType === 'all' && !search
              ? 'Use Send later from a message form to create one.'
              : 'Nothing matches these filters. Widen the search, status, or type.'}
          </Text>
        </View>
      ) : null}

      {/* Schedule List */}
      {rows.length > 0 ? (
        <View style={styles.listCard}>
          {rows.map((item, idx) => (
            <View key={item.id}>
              {idx > 0 ? <View style={styles.rowDivider} /> : null}
              <ScheduleItemRow item={item} busy={pendingId === item.id} run={run} />
            </View>
          ))}
        </View>
      ) : null}

      {/* Pagination */}
      {total > PAGE_SIZE || offset > 0 ? (
        <View style={styles.paginationRow}>
          <Text style={styles.paginationText}>
            {offset + 1}–{offset + rows.length} of {total}
          </Text>
          <View style={styles.paginationButtons}>
            <TouchableOpacity
              style={[styles.pageBtn, offset === 0 && styles.disabledBtn]}
              disabled={offset === 0}
              onPress={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
              activeOpacity={0.75}
            >
              <ChevronLeft size={15} color="#e9edef" strokeWidth={2} />
              <Text style={styles.pageBtnText}>Previous</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.pageBtn, offset + PAGE_SIZE >= total && styles.disabledBtn]}
              disabled={offset + PAGE_SIZE >= total}
              onPress={() => setOffset(offset + PAGE_SIZE)}
              activeOpacity={0.75}
            >
              <Text style={styles.pageBtnText}>Next</Text>
              <ChevronRight size={15} color="#e9edef" strokeWidth={2} />
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </ScrollView>
  )
}

interface ScheduledPageProps {
  onBack?: () => void
  onNavigate?: (route: AppRoute) => void
}

export default function ScheduledPage({ onBack, onNavigate }: ScheduledPageProps) {
  const device = useSelectedDevice()
  if (!device) {
    return (
      <ScrollView style={styles.screenRoot} contentContainerStyle={styles.guardContent}>
        <DeviceGuard />
      </ScrollView>
    )
  }
  return <ScheduleListView key={device} device={device} onBack={onBack} onNavigate={onNavigate} />
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 28,
    gap: 12,
  },
  guardContent: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingVertical: 24,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  topLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  iconCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
  },
  pageTitle: {
    fontSize: PAGE_TITLE_TEXT,
    fontWeight: '700',
    color: '#e9edef',
  },
  pageSubtitle: {
    fontSize: PAGE_SUBTITLE_TEXT,
    color: '#8696a0',
  },
  filterStripWrap: {
    minHeight: 38,
    justifyContent: 'center',
  },
  filterPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    height: 36,
    flexShrink: 0,
    borderRadius: 18,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: '#25d366',
    borderColor: '#25d366',
  },
  filterPillText: {
    fontSize: DETAIL_LABEL_TEXT,
    fontWeight: '500',
    color: '#8696a0',
  },
  filterPillTextActive: {
    color: '#0b141a',
    fontWeight: '700',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: DETAIL_VALUE_TEXT,
    color: '#e9edef',
    paddingVertical: 4,
  },
  typeSelectBtn: {
    height: 42,
    minWidth: 126,
    maxWidth: 165,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    paddingHorizontal: 14,
  },
  typeSelectText: {
    flex: 1,
    fontSize: DETAIL_VALUE_TEXT,
    color: '#e9edef',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.78)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 340,
    maxHeight: '75%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    padding: 12,
    gap: 6,
  },
  modalTitle: {
    fontSize: 15.5,
    fontWeight: '600',
    color: '#25d366',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  modalScroll: {
    maxHeight: 340,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  modalOptionActive: {
    backgroundColor: '#202c33',
  },
  modalOptionText: {
    fontSize: 14.5,
    color: '#e9edef',
  },
  modalOptionTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  errorBanner: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(241, 92, 109, 0.35)',
    backgroundColor: 'rgba(241, 92, 109, 0.12)',
    padding: 12,
  },
  errorBannerText: {
    fontSize: ITEM_DESC_TEXT,
    color: '#f15c6d',
  },
  skeletonStack: {
    gap: 10,
  },
  skeletonCard: {
    height: 92,
    borderRadius: 14,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: ITEM_TITLE_TEXT,
    fontWeight: '600',
    color: '#e9edef',
  },
  emptyDesc: {
    fontSize: ITEM_DESC_TEXT,
    color: '#8696a0',
    textAlign: 'center',
    maxWidth: 340,
  },
  listCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    overflow: 'hidden',
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#222e35',
  },
  itemCard: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 8,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  itemTitle: {
    fontSize: ITEM_TITLE_TEXT,
    fontWeight: '600',
    color: '#e9edef',
  },
  itemTypeText: {
    fontSize: DETAIL_LABEL_TEXT,
    color: '#25d366',
    textTransform: 'capitalize',
  },
  statusBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  statusBadgeText: {
    fontSize: DETAIL_LABEL_TEXT,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  itemSummary: {
    fontSize: ITEM_DESC_TEXT,
    color: '#e9edef',
  },
  errorLine: {
    fontSize: DETAIL_LABEL_TEXT,
    color: '#f15c6d',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: DETAIL_LABEL_TEXT,
    color: '#8696a0',
  },
  attemptsText: {
    fontSize: DETAIL_LABEL_TEXT,
    color: '#fcd34d',
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  resumeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: '#25d366',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  resumeBtnText: {
    fontSize: DETAIL_LABEL_TEXT,
    fontWeight: '700',
    color: '#0b141a',
  },
  pauseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  pauseBtnText: {
    fontSize: DETAIL_LABEL_TEXT,
    fontWeight: '600',
    color: '#fcd34d',
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(241, 92, 109, 0.35)',
    backgroundColor: 'rgba(241, 92, 109, 0.12)',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  cancelBtnText: {
    fontSize: DETAIL_LABEL_TEXT,
    fontWeight: '600',
    color: '#f15c6d',
  },
  disabledBtn: {
    opacity: 0.45,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  paginationText: {
    fontSize: DETAIL_LABEL_TEXT,
    color: '#8696a0',
  },
  paginationButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  pageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  pageBtnText: {
    fontSize: DETAIL_LABEL_TEXT,
    fontWeight: '600',
    color: '#e9edef',
  },
})
