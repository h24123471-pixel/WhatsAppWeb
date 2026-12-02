import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { Camera, Loader2, Mic, Paperclip, Send, Smile } from 'lucide-react'
import {
  ComposerAttachmentTray,
  type ComposerTrayActionId,
} from '@/components/chats/composer-attachment-tray'
import { ScheduleFields } from '@/features/send/schedule-fields'
import { useScheduleDraft } from '@/features/send/use-schedule-draft'
import { cn } from '@/lib/utils'

const COMPOSER_MAX_HEIGHT_PX = 256

type ScheduleDraftValue = ReturnType<typeof useScheduleDraft>['draft']
type SchedulePatchFn = ReturnType<typeof useScheduleDraft>['patch']

interface MessageComposerProps {
  draft: string
  onDraftChange: (value: string) => void
  onSendMessage: (trimmedMessage: string) => void
  isSending: boolean
  scheduleDraft: ScheduleDraftValue
  onPatchSchedule: SchedulePatchFn
  inputRef?: RefObject<HTMLTextAreaElement | null>
  onOpenEmoji?: () => void
  onAttachFile?: () => void
  onOpenCamera?: () => void
  onStartVoiceRecord?: () => void
  onSelectTrayAction?: (action: ComposerTrayActionId) => void
}

export function MessageComposer({
  draft,
  onDraftChange,
  onSendMessage,
  isSending,
  scheduleDraft,
  onPatchSchedule,
  inputRef,
  onOpenEmoji,
  onAttachFile,
  onOpenCamera,
  onStartVoiceRecord,
  onSelectTrayAction,
}: MessageComposerProps) {
  const localRef = useRef<HTMLTextAreaElement>(null)
  const textareaRef = inputRef ?? localRef
  const [showSchedule, setShowSchedule] = useState(false)
  const [showTray, setShowTray] = useState(false)

  const resizeTextarea = (el: HTMLTextAreaElement | null) => {
    if (!el) return
    el.style.height = 'auto'
    const nextHeight = Math.min(el.scrollHeight, COMPOSER_MAX_HEIGHT_PX)
    el.style.height = `${nextHeight}px`
    el.style.overflowY = el.scrollHeight > COMPOSER_MAX_HEIGHT_PX ? 'auto' : 'hidden'
  }

  useEffect(() => {
    resizeTextarea(textareaRef.current)
  }, [draft, textareaRef])

  useEffect(() => {
    if (!showTray || typeof window === 'undefined') return
    const vv = window.visualViewport
    if (!vv) return

    const initialHeight = vv.height
    const handleViewportResize = () => {
      if (vv.height < initialHeight - 100) {
        setShowTray(false)
      }
    }

    vv.addEventListener('resize', handleViewportResize)
    return () => vv.removeEventListener('resize', handleViewportResize)
  }, [showTray])

  const submitDraft = () => {
    const trimmed = draft.trim()
    if (!trimmed || isSending) return
    onSendMessage(trimmed)
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.overflowY = 'hidden'
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    submitDraft()
  }

  const handleAttachClick = () => {
    if (!showTray) {
      textareaRef.current?.blur()
    }
    setShowTray((prev) => !prev)
  }

  const handleTraySelect = (action: ComposerTrayActionId) => {
    if (onSelectTrayAction) {
      onSelectTrayAction(action)
      return
    }
    if (action === 'camera') {
      onOpenCamera?.()
    } else if (action === 'document' || action === 'gallery') {
      onAttachFile?.()
    }
  }

  const hasText = draft.trim().length > 0

  return (
    <div className="flex shrink-0 flex-col">
      <form className="wa-composer-wrap" onSubmit={handleSubmit}>
        {showSchedule && (
          <div className="wa-schedule-drawer">
            <ScheduleFields draft={scheduleDraft} patch={onPatchSchedule} />
          </div>
        )}

        <div className="wa-composer-card">
          <div className="wa-composer-input-row">
            <textarea
              ref={textareaRef}
              rows={1}
              placeholder="Message"
              value={draft}
              onFocus={() => {
                if (showTray) {
                  setShowTray(false)
                }
              }}
              onChange={(event) => {
                onDraftChange(event.target.value)
                resizeTextarea(event.currentTarget)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  submitDraft()
                }
              }}
            />
          </div>

          <div className="wa-composer-bottom-bar">
            <button
              type="button"
              className={cn('wa-reply-chip', showSchedule && 'is-open')}
              onClick={() => setShowSchedule((prev) => !prev)}
            >
              My reply
            </button>

            <div className="wa-composer-actions">
              <button
                type="button"
                className="wa-tool-btn"
                onClick={onOpenEmoji}
                aria-label="Emoji"
              >
                <Smile className="size-5" />
              </button>

              <button
                type="button"
                className={cn('wa-tool-btn', showTray && 'text-[#25d366]')}
                onClick={handleAttachClick}
                aria-label="Attach"
              >
                <Paperclip className="size-5" />
              </button>

              <button
                type="button"
                className="wa-tool-btn"
                onClick={onOpenCamera}
                aria-label="Camera"
              >
                <Camera className="size-5" />
              </button>

              {hasText ? (
                <button
                  type="submit"
                  disabled={isSending}
                  className="wa-send-btn ready-send"
                  aria-label="Send"
                >
                  {isSending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Send className="size-4" />
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isSending}
                  onClick={onStartVoiceRecord}
                  className="wa-send-btn is-mic"
                  aria-label="Record voice message"
                >
                  <Mic className="size-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </form>

      <ComposerAttachmentTray
        open={showTray}
        onClose={() => setShowTray(false)}
        onSelect={handleTraySelect}
      />
    </div>
  )
}
