import { useState } from 'react'
import type { ScheduleFields } from '../../api/send'

type WallTime = {
  year: number
  month: number
  day: number
  hours: number
  minutes: number
}

function wallTime(date: Date, timeZone: string): WallTime {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(date)
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value)
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hours: value('hour'),
    minutes: value('minute'),
  }
}

function wallTimeToDate(wall: WallTime, timeZone: string) {
  const target = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hours, wall.minutes)
  let timestamp = target

  // Adjust the UTC estimate until its displayed wall time matches the target.
  for (let i = 0; i < 3; i += 1) {
    const displayed = wallTime(new Date(timestamp), timeZone)
    const displayedAsUtc = Date.UTC(
      displayed.year,
      displayed.month - 1,
      displayed.day,
      displayed.hours,
      displayed.minutes,
    )
    const difference = target - displayedAsUtc
    if (difference === 0) break
    timestamp += difference
  }

  return new Date(timestamp)
}

export function browserTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export function parseIso(value: string | undefined) {
  if (!value) return undefined
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date
}

/**
 * The instant at `hours:minutes` on `day`'s calendar date, both read in
 * `timeZone`. Returned as a plain Date: TZDate#toISOString keeps the zone's
 * offset, and the wire format is UTC.
 */
export function atTime(day: Date, hours: number, minutes: number, timeZone: string) {
  return wallTimeToDate({ ...wallTime(day, timeZone), hours, minutes }, timeZone)
}

/** Moves `value` to `to` while keeping the date and time it showed in `from`. */
export function rezone(value: string | undefined, from: string, to: string) {
  const date = parseIso(value)
  if (!date) return value
  return wallTimeToDate(wallTime(date, from), to).toISOString()
}

/** The first whole minute strictly after `date`, so a clamped time is one the server accepts. */
export function nextMinute(date: Date) {
  return new Date((Math.floor(date.getTime() / 60_000) + 1) * 60_000)
}

function emptyDraft(): ScheduleFields {
  return { timezone: browserTimezone(), recurrence: 'once' }
}

export function useScheduleDraft() {
  const [draft, setDraft] = useState<ScheduleFields>(emptyDraft)
  const patch = (change: Partial<ScheduleFields>) =>
    setDraft((current) => ({ ...current, ...change }))
  const reset = () => setDraft(emptyDraft())
  return { draft, patch, reset }
}
