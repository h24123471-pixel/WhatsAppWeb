export const ACTION_MENU_TEXT = 17
export const BUBBLE_BODY_TEXT = 16
export const DELETED_MESSAGE_TEXT = 15

export const POPUP_SAFE_MARGIN = 10
export const POPUP_DEFAULT_WIDTH = 256

export type MessageActionKind =
  | 'reply'
  | 'react'
  | 'update'
  | 'forward'
  | 'star'
  | 'read'
  | 'played'
  | 'delete for me'
  | 'delete for all'

export interface LocalMessagePatch {
  emojis?: string[]
  starred?: boolean
  editedText?: string
  deleted?: boolean
  deletedForMe?: boolean
  deletedForAll?: boolean
}

export interface ActiveMessagePopupState {
  messageId: string
  isDeleted: boolean
  canDeleteForAll: boolean
  anchorX: number
  anchorY: number
  anchorHeight: number
}

export interface PanePopupBounds {
  width: number
  height: number
  composerHeight: number
}

export const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏']
export const PICKER_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🔥', '👏', '🎉', '💯']

export function clampNumber(value: number, min: number, max: number): number {
  if (max <= min) return min
  return Math.max(min, Math.min(value, max))
}

export function isServerMessageDeleted(message: {
  content?: string
  is_revoked?: boolean
  is_deleted?: boolean
  revoked?: boolean
  deleted?: boolean
  status?: string
}): boolean {
  const contentLower = (message.content || '').trim().toLowerCase()
  return Boolean(
    message.is_revoked ||
      message.is_deleted ||
      message.revoked ||
      message.deleted ||
      message.status === 'revoked' ||
      message.status === 'deleted' ||
      contentLower === 'this message was deleted',
  )
}

export function extractDeletedMessageIdsFromEvent(event: unknown): string[] {
  if (!event || typeof event !== 'object') return []
  const ev = event as {
    code?: string
    event?: string
    type?: string
    message?: string
    result?: Record<string, unknown> | null
    data?: Record<string, unknown> | null
  }

  const combined =
    `${ev.code || ''} ${ev.event || ''} ${ev.type || ''} ${ev.message || ''}`.toLowerCase()
  const isDeleteEvent =
    combined.includes('revoke') ||
    combined.includes('delete') ||
    combined.includes('deleted') ||
    combined.includes('unsend')

  if (!isDeleteEvent) return []

  const payload = (ev.result || ev.data || ev) as Record<string, unknown>
  const candidates = [
    payload.message_id,
    payload.messageId,
    payload.id,
    payload.target_message_id,
    payload.revoked_id,
  ]

  return candidates.filter((val): val is string => typeof val === 'string' && val.trim().length > 0)
}
