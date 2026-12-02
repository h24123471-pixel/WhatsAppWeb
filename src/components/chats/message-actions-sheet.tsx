import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  CheckCheck,
  ChevronDown,
  Edit3,
  Forward,
  SmilePlus,
  Star,
  Trash2,
  Volume2,
  X,
} from 'lucide-react'
import {
  deleteRequest,
  forwardRequest,
  playedRequest,
  reactRequest,
  readRequest,
  revokeRequest,
  starRequest,
  unstarRequest,
  updateRequest,
} from '@/api/message'
import { exec } from '@/api/request'
import { useActionMutation } from '@/hooks/use-action-mutation'
import { cn } from '@/lib/utils'

// ============================================================================
// UKUBWA WA MAANDISHI (FONT SIZE SCALE) — Badilisha hizi unavyotaka
// ============================================================================
export const ACTION_MENU_TEXT = 'text-[18px]'
export const BUBBLE_BODY_TEXT = 'text-[17px]'
export const DELETED_MESSAGE_TEXT = 'text-[16px] italic text-[#9aa0a6]'

export type MessageActionKind =
  | 'react'
  | 'update'
  | 'forward'
  | 'star'
  | 'read'
  | 'played'
  | 'revoke'
  | 'delete'

export interface LocalMessagePatch {
  emojis?: string[]
  starred?: boolean
  editedText?: string
  deleted?: boolean
}

const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏']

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

export function MessageBubbleDropdown({
  messageId,
  isDeleted,
  onQuickReact,
  onSelectAction,
}: {
  messageId: string
  isDeleted: boolean
  onQuickReact: (messageId: string, emoji: string) => void
  onSelectAction: (action: MessageActionKind, id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({})

  const computePosition = () => {
    const btn = buttonRef.current
    if (!btn) return

    const btnRect = btn.getBoundingClientRect()
    const chatPane =
      (btn.closest('.wa-messages-container') as HTMLElement | null) ||
      (btn.closest('.wa-right-card') as HTMLElement | null)

    const bounds = chatPane
      ? chatPane.getBoundingClientRect()
      : {
          left: 8,
          right: window.innerWidth - 8,
          top: 8,
          bottom: window.innerHeight - 8,
        }

    const menuWidth = Math.min(260, Math.max(210, bounds.right - bounds.left - 16))
    const estimatedMenuHeight = isDeleted ? 88 : 370

    let left = btnRect.right - menuWidth
    if (left < bounds.left + 8) {
      left = bounds.left + 8
    }
    if (left + menuWidth > bounds.right - 8) {
      left = bounds.right - menuWidth - 8
    }

    const spaceBelow = bounds.bottom - btnRect.bottom - 12
    const openUpward = spaceBelow < estimatedMenuHeight

    const top = openUpward
      ? Math.max(bounds.top + 8, btnRect.top - estimatedMenuHeight - 6)
      : Math.min(bounds.bottom - 12, btnRect.bottom + 6)

    setMenuStyle({
      position: 'fixed',
      left: `${Math.round(left)}px`,
      top: openUpward ? undefined : `${Math.round(top)}px`,
      bottom: openUpward ? `${Math.round(window.innerHeight - btnRect.top + 6)}px` : undefined,
      width: `${Math.round(menuWidth)}px`,
      maxHeight: `${Math.max(160, Math.min(390, Math.round(bounds.bottom - bounds.top - 16)))}px`,
    })
  }

  useEffect(() => {
    if (!open) return
    computePosition()

    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (!buttonRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false)
      }
    }

    const handleReposition = () => computePosition()

    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('resize', handleReposition)
    window.addEventListener('scroll', handleReposition, true)

    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('resize', handleReposition)
      window.removeEventListener('scroll', handleReposition, true)
    }
  }, [open, isDeleted])

  const pickAction = (action: MessageActionKind) => {
    setOpen(false)
    onSelectAction(action, messageId)
  }

  const pickEmoji = (emoji: string) => {
    setOpen(false)
    onQuickReact(messageId, emoji)
  }

  return (
    <div className="relative inline-flex shrink-0 items-center">
      <button
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          if (!open) {
            computePosition()
          }
          setOpen((prev) => !prev)
        }}
        aria-label="Message options"
        aria-expanded={open}
        className="flex h-6 w-6 items-center justify-center rounded-full text-[#9aa0a6] transition-colors hover:bg-white/10 hover:text-white"
      >
        <ChevronDown className="size-4" />
      </button>

      {open && (
        <div
          ref={menuRef}
          style={menuStyle}
          onClick={(e) => e.stopPropagation()}
          className="z-50 overflow-y-auto rounded-2xl border border-white/15 bg-[#1c1c1f] py-2 text-white shadow-2xl"
        >
          {!isDeleted && (
            <>
              <div className="flex items-center justify-between border-b border-white/10 px-2.5 pb-2">
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => pickEmoji(emoji)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-base transition-transform hover:scale-110 hover:bg-white/10"
                  >
                    {emoji}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => pickAction('react')}
                  aria-label="More reactions"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-sm font-semibold text-[#e4e6eb] hover:bg-white/15"
                >
                  +
                </button>
              </div>

              <div className="mt-1 flex flex-col">
                <button
                  type="button"
                  onClick={() => pickAction('react')}
                  className={cn(
                    'flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-white transition-colors hover:bg-white/10',
                    ACTION_MENU_TEXT,
                  )}
                >
                  <SmilePlus className="size-5 shrink-0 text-[#25d366]" />
                  <span>React</span>
                </button>

                <button
                  type="button"
                  onClick={() => pickAction('update')}
                  className={cn(
                    'flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-white transition-colors hover:bg-white/10',
                    ACTION_MENU_TEXT,
                  )}
                >
                  <Edit3 className="size-5 shrink-0 text-[#9aa0a6]" />
                  <span>Edit text</span>
                </button>

                <button
                  type="button"
                  onClick={() => pickAction('forward')}
                  className={cn(
                    'flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-white transition-colors hover:bg-white/10',
                    ACTION_MENU_TEXT,
                  )}
                >
                  <Forward className="size-5 shrink-0 text-[#9aa0a6]" />
                  <span>Forward</span>
                </button>

                <button
                  type="button"
                  onClick={() => pickAction('star')}
                  className={cn(
                    'flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-white transition-colors hover:bg-white/10',
                    ACTION_MENU_TEXT,
                  )}
                >
                  <Star className="size-5 shrink-0 text-[#9aa0a6]" />
                  <span>Star / Unstar</span>
                </button>

                <button
                  type="button"
                  onClick={() => pickAction('read')}
                  className={cn(
                    'flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-white transition-colors hover:bg-white/10',
                    ACTION_MENU_TEXT,
                  )}
                >
                  <CheckCheck className="size-5 shrink-0 text-[#25d366]" />
                  <span>Mark as read</span>
                </button>

                <button
                  type="button"
                  onClick={() => pickAction('played')}
                  className={cn(
                    'flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-white transition-colors hover:bg-white/10',
                    ACTION_MENU_TEXT,
                  )}
                >
                  <Volume2 className="size-5 shrink-0 text-[#9aa0a6]" />
                  <span>Mark audio played</span>
                </button>

                <div className="my-1 border-t border-white/10" />

                <button
                  type="button"
                  onClick={() => pickAction('revoke')}
                  className={cn(
                    'flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-red-400 transition-colors hover:bg-red-500/10',
                    ACTION_MENU_TEXT,
                  )}
                >
                  <Trash2 className="size-5 shrink-0" />
                  <span>Revoke (everyone)</span>
                </button>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => pickAction('delete')}
            className={cn(
              'flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-red-400 transition-colors hover:bg-red-500/10',
              ACTION_MENU_TEXT,
            )}
          >
            <Trash2 className="size-5 shrink-0" />
            <span>Delete (for me)</span>
          </button>
        </div>
      )}
    </div>
  )
}

export function BubbleEditForm({
  initialText,
  onSave,
  onCancel,
}: {
  initialText: string
  onSave: (newText: string) => void
  onCancel: () => void
}) {
  const [editValue, setEditValue] = useState(initialText)

  useEffect(() => {
    setEditValue(initialText)
  }, [initialText])

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const trimmed = editValue.trim()
        if (!trimmed) return
        onSave(trimmed)
      }}
      className="mt-1 flex flex-col gap-2"
    >
      <textarea
        rows={2}
        value={editValue}
        onChange={(e) => setEditValue(e.target.value)}
        className={cn(
          'w-full rounded-xl border border-white/20 bg-[#0e0e10] px-3 py-1.5 text-white focus:border-[#25d366] focus:outline-none',
          BUBBLE_BODY_TEXT,
        )}
      />
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full px-3 py-1 text-sm text-[#9aa0a6] hover:bg-white/10 hover:text-white"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="rounded-full bg-[#25d366] px-4 py-1 text-sm font-semibold text-[#0b141a] hover:bg-[#2ee573]"
        >
          Save
        </button>
      </div>
    </form>
  )
}

function QuickEmojiModal({
  messageId,
  onSendEmoji,
  onClose,
}: {
  messageId: string | null
  onSendEmoji: (messageId: string, emoji: string) => void
  onClose: () => void
}) {
  const [emoji, setEmoji] = useState('🔥')

  if (!messageId) return null

  const apply = (val: string) => {
    const clean = val.trim()
    if (!clean) return
    onSendEmoji(messageId, clean)
    onClose()
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#1c1c1f] p-4 text-white shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
          <span className="text-[18px] font-semibold text-[#25d366]">React</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#9aa0a6] hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="mb-3 flex flex-wrap gap-2">
          {['👍', '❤️', '😂', '😮', '😢', '🙏', '🔥', '👏', '🎉', '💯'].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => apply(item)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-xl transition hover:scale-110 hover:bg-white/20"
            >
              {item}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            apply(emoji)
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={emoji}
            onChange={(e) => setEmoji(e.target.value)}
            placeholder="Emoji"
            className="h-10 flex-1 rounded-full border border-white/15 bg-[#0e0e10] px-4 text-[18px] text-white focus:border-[#25d366] focus:outline-none"
          />
          <button
            type="submit"
            className="h-10 rounded-full bg-[#25d366] px-5 text-[16px] font-semibold text-[#0b141a] hover:bg-[#2ee573]"
          >
            Add
          </button>
        </form>
      </div>
    </div>
  )
}

function ForwardModal({
  messageId,
  onForward,
  onClose,
}: {
  messageId: string | null
  onForward: (messageId: string, phone: string) => void
  onClose: () => void
}) {
  const [phone, setPhone] = useState('')

  if (!messageId) return null

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#1c1c1f] p-4 text-white shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
          <span className="text-[18px] font-semibold text-[#25d366]">Forward</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#9aa0a6] hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            const trimmed = phone.trim()
            if (!trimmed) return
            onForward(messageId, trimmed)
            setPhone('')
            onClose()
          }}
          className="flex flex-col gap-3"
        >
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone or JID (e.g. 2557...)"
            className="h-11 w-full rounded-full border border-white/15 bg-[#0e0e10] px-4 text-[17px] text-white placeholder-[#9aa0a6] focus:border-[#25d366] focus:outline-none"
          />
          <button
            type="submit"
            className="h-10 rounded-full bg-[#25d366] px-5 text-[16px] font-semibold text-[#0b141a] hover:bg-[#2ee573]"
          >
            Forward
          </button>
        </form>
      </div>
    </div>
  )
}

export function useMessageActions({
  chatJid,
  deviceId,
  patches,
  setPatches,
  setEditingMessageId,
}: {
  chatJid: string
  deviceId: string
  patches: Record<string, LocalMessagePatch>
  setPatches: React.Dispatch<React.SetStateAction<Record<string, LocalMessagePatch>>>
  setEditingMessageId: React.Dispatch<React.SetStateAction<string | null>>
}) {
  const queryClient = useQueryClient()
  const [customReactMessageId, setCustomReactMessageId] = useState<string | null>(null)
  const [forwardMessageId, setForwardMessageId] = useState<string | null>(null)

  const invalidateChatMessages = () => {
    void queryClient.invalidateQueries({
      queryKey: ['chat-messages', deviceId, chatJid],
    })
  }

  const reactMutation = useActionMutation(
    ({ messageId, emoji }: { messageId: string; emoji: string }) =>
      exec(reactRequest(messageId, { phone: chatJid, emoji })),
    {
      successMessage: 'Reaction sent',
      onSuccess: invalidateChatMessages,
    },
  )

  const editMutation = useActionMutation(
    ({ messageId, text }: { messageId: string; text: string }) =>
      exec(updateRequest(messageId, { phone: chatJid, message: text })),
    {
      successMessage: 'Message updated',
      onSuccess: invalidateChatMessages,
    },
  )

  const starMutation = useActionMutation(
    ({ messageId, starred }: { messageId: string; starred: boolean }) =>
      exec(
        starred
          ? starRequest(messageId, { phone: chatJid })
          : unstarRequest(messageId, { phone: chatJid }),
      ),
    {
      successMessage: 'Updated star',
      onSuccess: invalidateChatMessages,
    },
  )

  const readMutation = useActionMutation(
    (messageId: string) => exec(readRequest(messageId, { phone: chatJid })),
    {
      successMessage: 'Marked as read',
      onSuccess: invalidateChatMessages,
    },
  )

  const playedMutation = useActionMutation(
    (messageId: string) => exec(playedRequest(messageId, { phone: chatJid })),
    {
      successMessage: 'Marked audio played',
      onSuccess: invalidateChatMessages,
    },
  )

  const revokeMutation = useActionMutation(
    (messageId: string) => exec(revokeRequest(messageId, { phone: chatJid })),
    {
      successMessage: 'Message revoked',
      onSuccess: invalidateChatMessages,
    },
  )

  const deleteMutation = useActionMutation(
    (messageId: string) => exec(deleteRequest(messageId, { phone: chatJid })),
    {
      successMessage: 'Message deleted',
      onSuccess: invalidateChatMessages,
    },
  )

  const forwardMutation = useActionMutation(
    ({ messageId, phone }: { messageId: string; phone: string }) =>
      exec(forwardRequest(messageId, { phone })),
    {
      successMessage: 'Message forwarded',
      onSuccess: invalidateChatMessages,
    },
  )

  const handleQuickReact = (messageId: string, emoji: string) => {
    setPatches((prev) => {
      const existingEmojis = prev[messageId]?.emojis ?? []
      const nextEmojis = existingEmojis.includes(emoji)
        ? existingEmojis
        : [...existingEmojis, emoji]
      return {
        ...prev,
        [messageId]: { ...(prev[messageId] ?? {}), emojis: nextEmojis },
      }
    })
    reactMutation.mutate({ messageId, emoji })
  }

  const handleSaveEdit = (messageId: string, newText: string) => {
    setPatches((prev) => ({
      ...prev,
      [messageId]: { ...(prev[messageId] ?? {}), editedText: newText },
    }))
    setEditingMessageId(null)
    editMutation.mutate({ messageId, text: newText })
  }

  const handleSelectAction = (action: MessageActionKind, messageId: string) => {
    if (action === 'react') {
      setCustomReactMessageId(messageId)
      return
    }
    if (action === 'update') {
      setEditingMessageId(messageId)
      return
    }
    if (action === 'forward') {
      setForwardMessageId(messageId)
      return
    }
    if (action === 'star') {
      const nextStarred = !Boolean(patches[messageId]?.starred)
      setPatches((prev) => ({
        ...prev,
        [messageId]: { ...(prev[messageId] ?? {}), starred: nextStarred },
      }))
      starMutation.mutate({ messageId, starred: nextStarred })
      return
    }
    if (action === 'read') {
      readMutation.mutate(messageId)
      return
    }
    if (action === 'played') {
      playedMutation.mutate(messageId)
      return
    }
    if (action === 'revoke') {
      setPatches((prev) => ({
        ...prev,
        [messageId]: { ...(prev[messageId] ?? {}), deleted: true },
      }))
      revokeMutation.mutate(messageId)
      return
    }
    if (action === 'delete') {
      setPatches((prev) => ({
        ...prev,
        [messageId]: { ...(prev[messageId] ?? {}), deleted: true },
      }))
      deleteMutation.mutate(messageId)
    }
  }

  const actionModals = (
    <>
      <QuickEmojiModal
        messageId={customReactMessageId}
        onSendEmoji={handleQuickReact}
        onClose={() => setCustomReactMessageId(null)}
      />
      <ForwardModal
        messageId={forwardMessageId}
        onForward={(messageId, phone) => forwardMutation.mutate({ messageId, phone })}
        onClose={() => setForwardMessageId(null)}
      />
    </>
  )

  return {
    handleQuickReact,
    handleSaveEdit,
    handleSelectAction,
    actionModals,
  }
}
