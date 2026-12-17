import type { ChatInfo, MessageInfo } from '../../api/chat'
import type { NewsletterMetadata } from '../../api/newsletter'
import { channelName } from '../newsletter/channel'
import { chatDisplayName } from '../chat/display-name'
import { isZeroTime } from '../../lib/format'

export const MESSAGE_PAGE_SIZE = 30
export const CHANNEL_FULL_LIST_FILTERS = { search: '', hasMedia: false, offset: 0 }
export const CHANNEL_MESSAGE_FILTERS = { search: '', mediaOnly: false, offset: 0 }

const countFormat = new Intl.NumberFormat(undefined, { notation: 'compact' })
const shortDayMonthYearFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function isNewsletterChannel(chat: ChatInfo): boolean {
  return chat.jid.toLowerCase().endsWith('@newsletter')
}

export function resolveNewsletterTitle(chat: ChatInfo, meta?: NewsletterMetadata): string {
  if (meta) {
    return channelName(meta)
  }
  if (chat.name?.trim()) {
    return chat.name.trim()
  }
  const display = chatDisplayName(chat)
  return display && display !== chat.jid ? display : chat.jid.split('@')[0] || chat.jid
}

export function resolveNewsletterFollowersLabel(meta?: NewsletterMetadata): string | null {
  const subscribers = Number(meta?.thread_metadata?.subscribers_count)
  if (subscribers > 0) {
    return `${countFormat.format(subscribers)} followers`
  }
  return null
}

export function resolveNewsletterSubtitle(meta?: NewsletterMetadata): string {
  return resolveNewsletterFollowersLabel(meta) ?? 'Channel'
}

export function sortMessagesChronologically(messages: MessageInfo[]): MessageInfo[] {
  return [...messages].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  )
}

function formatClockHHmm(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

export function formatChannelRelativeTime(timestamp: string | undefined): string {
  if (!timestamp || isZeroTime(timestamp)) return ''
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) return ''

  const diffMs = Math.max(0, Date.now() - parsed.getTime())
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffSeconds < 60) return 'now'
  if (diffMinutes < 60) return `${diffMinutes}min`
  if (diffHours < 24) return `${diffHours}h`
  if (diffDays < 7) return `${diffDays}d`
  return shortDayMonthYearFormat.format(parsed)
}

export function formatChannelMessageMetaTime(timestamp: string | undefined): string {
  if (!timestamp || isZeroTime(timestamp)) return ''
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) return ''

  const clock = formatClockHHmm(parsed)
  const diffMs = Math.max(0, Date.now() - parsed.getTime())
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffSeconds < 60) return `now · ${clock}`
  if (diffMinutes < 60) return `${diffMinutes}min · ${clock}`
  if (diffHours < 24) return `${diffHours}h · ${clock}`
  if (diffDays < 7) return `${diffDays}d · ${clock}`
  return `${shortDayMonthYearFormat.format(parsed)} · ${clock}`
}

export function buildNewsletterMetaMap(
  items: NewsletterMetadata[],
): Map<string, NewsletterMetadata> {
  const map = new Map<string, NewsletterMetadata>()
  for (const item of items) {
    if (item.id) {
      map.set(item.id.toLowerCase(), item)
    }
  }
  return map
}

export function mergeNewsletterChannels(
  allItems: ChatInfo[],
  newsletterMetaByJid: Map<string, NewsletterMetadata>,
): ChatInfo[] {
  const byJid = new Map<string, ChatInfo>()

  for (const chat of allItems) {
    if (isNewsletterChannel(chat)) {
      const meta = newsletterMetaByJid.get(chat.jid.toLowerCase())
      byJid.set(chat.jid.toLowerCase(), {
        ...chat,
        name: chat.name || (meta ? channelName(meta) : chat.name),
      })
    }
  }

  for (const [jidKey, meta] of newsletterMetaByJid.entries()) {
    if (!byJid.has(jidKey)) {
      byJid.set(jidKey, {
        jid: meta.id,
        name: channelName(meta),
        last_message_time: '',
        ephemeral_expiration: 0,
        created_at: '',
        updated_at: '',
        archived: false,
      })
    }
  }

  return Array.from(byJid.values())
}
