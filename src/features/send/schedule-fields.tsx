import React, { useEffect, useMemo, useState } from 'react'
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import type { ScheduleFields as ApiScheduleFields } from '../../api/send'
import { useAppInfo } from '../../hooks/use-app-info'
import {
  atTime,
  browserTimezone,
  nextMinute,
  parseIso,
  rezone,
} from './use-schedule-draft'

export type ScheduleDraft = ApiScheduleFields

type IntlWithSupportedValues = typeof Intl & {
  supportedValuesOf?: (key: 'timeZone') => string[]
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const ALL_WEEKDAYS = WEEKDAYS.map((_, day) => day)

function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  return Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)])) as {
    year: number
    month: number
    day: number
    hour: number
    minute: number
  }
}

/** Convert wall-clock fields in a timezone to the corresponding instant. */
function fromZonedParts(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
) {
  const target = Date.UTC(year, month, day, hour, minute)
  let instant = target
  // Re-evaluate the timezone offset because it can change at DST boundaries.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = zonedParts(new Date(instant), timeZone)
    const represented = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute)
    const difference = target - represented
    instant += difference
    if (difference === 0) break
  }
  return new Date(instant)
}

/** `HH:mm` of a zoned date, matching what the date row shows. */
function toTimeInput(date: Date | undefined, timeZone: string) {
  if (!date) return ''
  const { hour, minute } = zonedParts(date, timeZone)
  const hours = String(hour).padStart(2, '0')
  const minutes = String(minute).padStart(2, '0')
  return `${hours}:${minutes}`
}

function toDateInput(date: Date | undefined, timeZone: string) {
  if (!date) return ''
  const { year: partYear, month: partMonth, day: partDay } = zonedParts(date, timeZone)
  const year = String(partYear).padStart(4, '0')
  const month = String(partMonth).padStart(2, '0')
  const day = String(partDay).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseDateParts(raw: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  return { year, month: month - 1, day }
}

function parseTimeParts(raw: string): { hours: number; minutes: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null
  return { hours, minutes }
}

/** `end` unless it is no longer after `first`; the server rejects such an end, so drop it. */
function endAfter(end: string | undefined, first: string | undefined) {
  return end && first && new Date(end) <= new Date(first) ? undefined : end
}

function timezoneOptions(current: string): string[] {
  const intlExtended = Intl as IntlWithSupportedValues
  const zones =
    typeof intlExtended.supportedValuesOf === 'function'
      ? intlExtended.supportedValuesOf('timeZone')
      : []
  return zones.includes(current) ? zones : [current, ...zones]
}

const RECURRENCE_OPTIONS: { value: NonNullable<ScheduleDraft['recurrence']>; label: string }[] = [
  { value: 'once', label: 'Once' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]

function DateTimeField({
  label,
  value,
  onChange,
  min,
  timeZone,
  required,
}: {
  label: string
  value: string | undefined
  onChange: (iso: string | undefined) => void
  /** Earliest allowed instant; a schedule can never point into the past. */
  min: Date
  /** The IANA zone the date and time are read and written in. */
  timeZone: string
  required?: boolean
}) {
  const parsed = parseIso(value)
  const selected = parsed

  const [dateText, setDateText] = useState(() => toDateInput(selected, timeZone))
  const [timeText, setTimeText] = useState(() => toTimeInput(selected, timeZone))

  useEffect(() => {
    setDateText(toDateInput(selected, timeZone))
    setTimeText(toTimeInput(selected, timeZone))
  }, [value, timeZone, selected])

  const formattedSummary = selected
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone }).format(selected)
    : 'Not set'

  const applyDateAndTime = (nextDateText: string, nextTimeText: string) => {
    const dateParts = parseDateParts(nextDateText)
    if (!dateParts) return

    const baseDay = fromZonedParts(
      dateParts.year,
      dateParts.month,
      dateParts.day,
      selected ? zonedParts(selected, timeZone).hour : 9,
      selected ? zonedParts(selected, timeZone).minute : 0,
      timeZone,
    )

    const timeParts = parseTimeParts(nextTimeText)
    const selectedParts = selected ? zonedParts(selected, timeZone) : undefined
    const hours = timeParts ? timeParts.hours : (selectedParts?.hour ?? 9)
    const minutes = timeParts ? timeParts.minutes : (selectedParts?.minute ?? 0)

    const candidate = atTime(baseDay, hours, minutes, timeZone)
    const clamped = candidate <= min ? nextMinute(min) : candidate
    onChange(clamped.toISOString())
    setDateText(toDateInput(clamped, timeZone))
    setTimeText(toTimeInput(clamped, timeZone))
  }

  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.hintInline}>{formattedSummary}</Text>
      </View>

      <View style={styles.dateTimeRow}>
        <TextInput
          style={[styles.input, styles.dateInput]}
          placeholder="YYYY-MM-DD"
          placeholderTextColor="#8696a0"
          value={dateText}
          onChangeText={setDateText}
          onBlur={() => applyDateAndTime(dateText, timeText)}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="numbers-and-punctuation"
        />

        <TextInput
          style={[styles.input, styles.timeInput]}
          placeholder="HH:mm"
          placeholderTextColor="#8696a0"
          value={timeText}
          onChangeText={setTimeText}
          onBlur={() => applyDateAndTime(dateText, timeText)}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="numbers-and-punctuation"
        />

        {!required && selected ? (
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => {
              onChange(undefined)
              setDateText('')
              setTimeText('')
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.iconBtnText}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  )
}

function TimezoneField({ value, onChange }: { value: string; onChange: (zone: string) => void }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const zones = useMemo<string[]>(() => timezoneOptions(value), [value])

  const filteredZones = useMemo<string[]>(() => {
    const q = search.trim().toLowerCase()
    if (!q) return zones
    return zones.filter((zone: string) => zone.toLowerCase().includes(q))
  }, [zones, search])

  return (
    <View style={styles.field}>
      <Text style={styles.label}>Timezone</Text>

      <TouchableOpacity
        style={styles.selectTrigger}
        onPress={() => {
          setSearch('')
          setOpen(true)
        }}
        activeOpacity={0.8}
      >
        <Text style={styles.selectText} numberOfLines={1} ellipsizeMode="tail">
          {value}
        </Text>
        <Text style={styles.chevron}>▾</Text>
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Select timezone</Text>
            <View style={styles.modalSearchWrap}>
              <TextInput
                style={styles.input}
                placeholder="Search timezone..."
                placeholderTextColor="#8696a0"
                value={search}
                onChangeText={setSearch}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
            <ScrollView style={styles.zoneScroll} keyboardShouldPersistTaps="handled">
              {filteredZones.length === 0 ? (
                <Text style={styles.emptyZoneText}>No timezone found.</Text>
              ) : (
                filteredZones.map((zone: string) => {
                  const active = zone === value
                  return (
                    <TouchableOpacity
                      key={zone}
                      style={[styles.optionRow, active && styles.optionRowActive]}
                      onPress={() => {
                        onChange(zone)
                        setOpen(false)
                      }}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[styles.optionText, active && styles.optionTextActive]}
                        numberOfLines={1}
                      >
                        {zone}
                      </Text>
                      {active ? <Text style={styles.check}>✓</Text> : null}
                    </TouchableOpacity>
                  )
                })
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

export function ScheduleFields({
  draft,
  patch,
}: {
  draft: ScheduleDraft
  patch: (change: Partial<ScheduleDraft>) => void
}) {
  const { data: info } = useAppInfo()
  /** Derived so clearing the draft — after a send — also collapses the panel. */
  const enabled = Boolean(draft.scheduled_at)
  const localTimezone = useMemo(
    () => draft.timezone || browserTimezone(),
    [draft.timezone],
  )
  const recurrence = draft.recurrence || 'once'
  const now = new Date()
  const firstSend = parseIso(draft.scheduled_at)

  const [recurrenceOpen, setRecurrenceOpen] = useState(false)
  const [occurrencesInfoOpen, setOccurrencesInfoOpen] = useState(false)
  const [dayOfMonthText, setDayOfMonthText] = useState(() =>
    draft.day_of_month ? String(draft.day_of_month) : '',
  )
  const [occurrenceLimitText, setOccurrenceLimitText] = useState(() =>
    draft.occurrence_limit ? String(draft.occurrence_limit) : '',
  )

  useEffect(() => {
    setDayOfMonthText(draft.day_of_month ? String(draft.day_of_month) : '')
  }, [draft.day_of_month])

  useEffect(() => {
    setOccurrenceLimitText(draft.occurrence_limit ? String(draft.occurrence_limit) : '')
  }, [draft.occurrence_limit])

  // Servers without the scheduler never see the panel, so the draft never gains scheduled_at.
  if (!info?.scheduled_sends) return null

  const enable = (value: boolean) => {
    if (value) {
      const initial = new Date(Date.now() + 10 * 60_000)
      patch({ scheduled_at: initial.toISOString(), timezone: localTimezone })
    } else {
      // Back to an empty draft, keeping only the chosen timezone.
      patch({
        scheduled_at: undefined,
        recurrence: 'once',
        weekdays: undefined,
        day_of_month: undefined,
        end_at: undefined,
        occurrence_limit: undefined,
      })
    }
  }

  /** A user who picked 09:00 still means 09:00 after switching zones. */
  const changeTimezone = (zone: string) => {
    const rezoned = rezone(draft.scheduled_at, localTimezone, zone)
    // The same wall clock in a zone further east can already be past.
    const scheduledAt =
      rezoned && new Date(rezoned) <= now ? nextMinute(now).toISOString() : rezoned
    patch({
      timezone: zone,
      scheduled_at: scheduledAt,
      // The clamp above can move the first send onto or past the end.
      end_at: endAfter(rezone(draft.end_at, localTimezone, zone), scheduledAt),
    })
  }

  const changeRecurrence = (value: ScheduleDraft['recurrence']) => {
    patch({
      recurrence: value,
      weekdays: value === 'weekly' ? draft.weekdays : undefined,
      day_of_month: value === 'monthly' ? draft.day_of_month : undefined,
      end_at: value === 'once' ? undefined : draft.end_at,
      occurrence_limit: value === 'once' ? undefined : draft.occurrence_limit,
    })
  }

  /**
   * Daily is every weekday, so it shows all seven chips lit. Dropping one falls
   * back to weekly, and lighting the seventh climbs back to daily; the wire
   * payload still sends no weekdays for daily.
   */
  const selectedWeekdays = recurrence === 'daily' ? ALL_WEEKDAYS : (draft.weekdays ?? [])

  const toggleWeekday = (day: number) => {
    const exists = selectedWeekdays.includes(day)
    const nextDays = exists
      ? selectedWeekdays.filter((d) => d !== day)
      : [...selectedWeekdays, day].sort((a, b) => a - b)

    if (nextDays.length === ALL_WEEKDAYS.length) {
      patch({ recurrence: 'daily', weekdays: undefined })
    } else {
      patch({ recurrence: 'weekly', weekdays: nextDays })
    }
  }

  const recurrenceLabel =
    RECURRENCE_OPTIONS.find((item) => item.value === recurrence)?.label ?? recurrence

  return (
    <View style={styles.panel}>
      <TouchableOpacity
        style={styles.toggleHeader}
        onPress={() => enable(!enabled)}
        activeOpacity={0.8}
      >
        <View style={[styles.checkboxBox, enabled && styles.checkboxBoxChecked]}>
          {enabled ? <Text style={styles.checkboxTick}>✓</Text> : null}
        </View>
        <Text style={styles.toggleLabel}>Send later or repeat</Text>
      </TouchableOpacity>

      {enabled ? (
        <View style={styles.bodyStack}>
          <DateTimeField
            label="First send"
            value={draft.scheduled_at}
            onChange={(iso) => patch({ scheduled_at: iso, end_at: endAfter(draft.end_at, iso) })}
            min={now}
            timeZone={localTimezone}
            required
          />

          <View style={styles.field}>
            <Text style={styles.label}>Recurrence</Text>
            <TouchableOpacity
              style={styles.selectTrigger}
              onPress={() => setRecurrenceOpen(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.selectText} numberOfLines={1} ellipsizeMode="tail">
                {recurrenceLabel}
              </Text>
              <Text style={styles.chevron}>▾</Text>
            </TouchableOpacity>
          </View>

          {recurrence === 'daily' || recurrence === 'weekly' ? (
            <View style={styles.field}>
              <Text style={styles.label}>Weekdays</Text>
              <View style={styles.weekdaysRow}>
                {WEEKDAYS.map((dayLabel, day) => {
                  const active = selectedWeekdays.includes(day)
                  return (
                    <TouchableOpacity
                      key={dayLabel}
                      style={[styles.dayChip, active && styles.dayChipActive]}
                      onPress={() => toggleWeekday(day)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.dayChipText, active && styles.dayChipTextActive]}>
                        {dayLabel}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            </View>
          ) : null}

          {recurrence === 'monthly' ? (
            <View style={styles.field}>
              <Text style={styles.label}>Day of month</Text>
              <TextInput
                style={styles.input}
                placeholder="1 - 31"
                placeholderTextColor="#8696a0"
                value={dayOfMonthText}
                onChangeText={(text) => {
                  const clean = text.replace(/[^0-9]/g, '')
                  setDayOfMonthText(clean)
                  const parsedDay = Number(clean)
                  patch({
                    day_of_month:
                      parsedDay >= 1 && parsedDay <= 31 ? parsedDay : undefined,
                  })
                }}
                keyboardType="number-pad"
              />
            </View>
          ) : null}

          {recurrence !== 'once' ? (
            <View style={styles.repeatSection}>
              <DateTimeField
                label="End date (optional)"
                value={draft.end_at}
                onChange={(iso) => patch({ end_at: iso })}
                min={firstSend && firstSend > now ? firstSend : now}
                timeZone={localTimezone}
              />

              <View style={styles.field}>
                <View style={styles.labelWithAction}>
                  <Text style={styles.label}>Occurrences (optional)</Text>
                  <TouchableOpacity
                    onPress={() => setOccurrencesInfoOpen(true)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.infoLink}>What are occurrences?</Text>
                  </TouchableOpacity>
                </View>

                <TextInput
                  style={styles.input}
                  placeholder="Unlimited"
                  placeholderTextColor="#8696a0"
                  value={occurrenceLimitText}
                  onChangeText={(text) => {
                    const clean = text.replace(/[^0-9]/g, '')
                    setOccurrenceLimitText(clean)
                    const parsedCount = Number(clean)
                    patch({
                      occurrence_limit: parsedCount >= 1 ? parsedCount : undefined,
                    })
                  }}
                  keyboardType="number-pad"
                />
              </View>
            </View>
          ) : null}

          <TimezoneField value={localTimezone} onChange={changeTimezone} />

          <Text style={styles.footerNote}>
            Times use {localTimezone}. Uploaded media is stored on the server for delayed delivery.
          </Text>
        </View>
      ) : null}

      <Modal
        visible={recurrenceOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRecurrenceOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setRecurrenceOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Recurrence</Text>
            {RECURRENCE_OPTIONS.map((item) => {
              const active = item.value === recurrence
              return (
                <TouchableOpacity
                  key={item.value}
                  style={[styles.optionRow, active && styles.optionRowActive]}
                  onPress={() => {
                    changeRecurrence(item.value)
                    setRecurrenceOpen(false)
                  }}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.optionText, active && styles.optionTextActive]}>
                    {item.label}
                  </Text>
                  {active ? <Text style={styles.check}>✓</Text> : null}
                </TouchableOpacity>
              )
            })}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={occurrencesInfoOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setOccurrencesInfoOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOccurrencesInfoOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>What are occurrences?</Text>
            <Text style={styles.modalBody}>
              Stop the schedule after this many sends. Leave it empty to keep repeating until the
              end date, or until you pause it.
            </Text>
            <TouchableOpacity
              style={styles.closeModalBtn}
              onPress={() => setOccurrencesInfoOpen(false)}
              activeOpacity={0.8}
            >
              <Text style={styles.closeModalBtnText}>Got it</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 12,
    gap: 12,
  },
  toggleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#8696a0',
    backgroundColor: '#0b141a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    borderColor: '#25d366',
    backgroundColor: '#25d366',
  },
  checkboxTick: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0b141a',
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e9edef',
  },
  bodyStack: {
    flexDirection: 'column',
    gap: 12,
    paddingTop: 4,
  },
  repeatSection: {
    flexDirection: 'column',
    gap: 12,
  },
  field: {
    flexDirection: 'column',
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  labelWithAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  hintInline: {
    fontSize: 12,
    color: '#8696a0',
  },
  infoLink: {
    fontSize: 12,
    fontWeight: '500',
    color: '#25d366',
    textDecorationLine: 'underline',
  },
  dateTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#0b141a',
    color: '#e9edef',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  dateInput: {
    flex: 1,
    fontFamily: 'monospace',
  },
  timeInput: {
    width: 88,
    fontFamily: 'monospace',
    textAlign: 'center',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#e9edef',
  },
  selectTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  selectText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#e9edef',
  },
  chevron: {
    fontSize: 12,
    color: '#8696a0',
  },
  weekdaysRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dayChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
  },
  dayChipActive: {
    borderColor: '#25d366',
    backgroundColor: 'rgba(37, 211, 102, 0.16)',
  },
  dayChipText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#e9edef',
  },
  dayChipTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  footerNote: {
    fontSize: 12,
    lineHeight: 17,
    color: '#8696a0',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 360,
    maxHeight: '80%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingVertical: 10,
  },
  modalTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e9edef',
    paddingHorizontal: 14,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  modalSearchWrap: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
  },
  zoneScroll: {
    maxHeight: 300,
  },
  emptyZoneText: {
    fontSize: 13,
    color: '#8696a0',
    padding: 14,
    textAlign: 'center',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  optionRowActive: {
    backgroundColor: 'rgba(37, 211, 102, 0.1)',
  },
  optionText: {
    flex: 1,
    fontSize: 14,
    color: '#e9edef',
  },
  optionTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  check: {
    fontSize: 14,
    color: '#25d366',
    fontWeight: '700',
  },
  modalBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#e9edef',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  closeModalBtn: {
    alignSelf: 'flex-end',
    marginRight: 14,
    marginTop: 4,
    borderRadius: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  closeModalBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0b141a',
  },
})
