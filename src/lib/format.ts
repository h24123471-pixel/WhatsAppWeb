export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'kB', 'MB', 'GB', 'TB']
  const power = Math.min(Math.floor(Math.log10(bytes) / 3), units.length - 1)
  const value = bytes / 1000 ** power
  return `${value % 1 === 0 ? value : value.toFixed(1)} ${units[power]}`
}

function createDateFormatter(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat | null {
  try {
    return new Intl.DateTimeFormat(undefined, options)
  } catch {
    return null
  }
}

const dateFormat = createDateFormatter({
  dateStyle: 'medium',
  timeStyle: 'short',
})

/**
 * True for missing/zero timestamps: gowa stores Go's zero time
 * (0001-01-01) on chat rows created from contact sync before any
 * message exists, and epoch 0 is equally meaningless to display.
 */
export function isZeroTime(iso: string | null | undefined): boolean {
  if (!iso) return true
  const millis = new Date(iso).getTime()
  return Number.isNaN(millis) || millis <= 0
}

export function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  if (dateFormat) {
    try {
      return dateFormat.format(date)
    } catch {
      // Fallback below
    }
  }
  return date.toISOString().replace('T', ' ').slice(0, 16)
}

const dayFormat = createDateFormatter({ dateStyle: 'medium' })

/** Calendar date only, for metadata where the time of day adds nothing. */
export function formatDay(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  if (dayFormat) {
    try {
      return dayFormat.format(date)
    } catch {
      // Fallback below
    }
  }
  return date.toISOString().slice(0, 10)
}

/** Compact duration such as "3d 4h", "2h 5m" or "12m". */
export function formatDuration(totalSeconds: number): string {
  const days = Math.floor(totalSeconds / 86_400)
  const hours = Math.floor((totalSeconds % 86_400) / 3_600)
  const minutes = Math.floor((totalSeconds % 3_600) / 60)
  if (days) return `${days}d ${hours}h`
  if (hours) return `${hours}h ${minutes}m`
  return `${minutes}m`
}
