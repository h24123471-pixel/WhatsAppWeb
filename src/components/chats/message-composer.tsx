import { useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react'
import {
  Keyboard,
  Platform,
  StyleSheet,
  TextInput,
  View,
} from 'react-native'
import { ScheduleFields } from '../../features/send/schedule-fields'
import { useScheduleDraft } from '../../features/send/use-schedule-draft'
import {
  ATTACH_ENABLED,
  COMPOSER_MAX_HEIGHT_PX,
  isAttachFlagActive,
  type ComposerReplyTarget,
} from '../../features/chat/message-composer.helpers'
import { ComposerBottomBar } from '../ui/chat/messagecomposer/ComposerBottomBar'
import { ComposerReplyBar } from '../ui/chat/messagecomposer/ComposerReplyBar'
import {
  ComposerAttachmentTray,
  type ComposerTrayActionId,
} from './composer-attachment-tray'

export { ATTACH_ENABLED, type ComposerReplyTarget } from '../../features/chat/message-composer.helpers'

type ScheduleDraftValue = ReturnType<typeof useScheduleDraft>['draft']
type SchedulePatchFn = ReturnType<typeof useScheduleDraft>['patch']
type TextInputHandle = ComponentRef<typeof TextInput>

interface MessageComposerProps {
  draft: string
  onDraftChange: (value: string) => void
  onSendMessage: (trimmedMessage: string) => void
  isSending: boolean
  scheduleDraft: ScheduleDraftValue
  onPatchSchedule: SchedulePatchFn
  inputRef?: RefObject<TextInputHandle | null>
  attachEnabled?: 0 | 1 | boolean
  canCompose?: boolean
  replyTarget?: ComposerReplyTarget | null
  onCancelReply?: () => void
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
  attachEnabled,
  canCompose = true,
  replyTarget,
  onCancelReply,
  onOpenEmoji,
  onAttachFile,
  onOpenCamera,
  onStartVoiceRecord,
  onSelectTrayAction,
}: MessageComposerProps) {
  const localRef = useRef<TextInputHandle>(null)
  const textInputRef = inputRef ?? localRef
  const [showSchedule, setShowSchedule] = useState(false)
  const [showTray, setShowTray] = useState(false)
  const [inputHeight, setInputHeight] = useState<number>(42)
  const [keyboardHeight, setKeyboardHeight] = useState<number>(0)

  const canAttach = isAttachFlagActive(attachEnabled)

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow'
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide'

    const onShow = Keyboard.addListener(showEvent, (e) => {
      const h = e.endCoordinates?.height ?? 0
      setKeyboardHeight(h > 0 ? h : 0)
    })
    const onHide = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0)
    })

    return () => {
      onShow.remove()
      onHide.remove()
    }
  }, [])

  useEffect(() => {
    if (!canAttach && showTray) {
      setShowTray(false)
    }
  }, [canAttach, showTray])

  if (!canCompose) {
    return null
  }

  const submitDraft = () => {
    const trimmed = draft.trim()
    if (!trimmed || isSending) return
    onSendMessage(trimmed)
    setInputHeight(42)
  }

  const handleAttachClick = () => {
    if (!canAttach) return
    if (!showTray) {
      textInputRef.current?.blur()
    }
    setShowTray((prev) => !prev)
  }

  const handleTraySelect = (action: ComposerTrayActionId) => {
    if (!canAttach) return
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
  const keyboardLiftPad = keyboardHeight > 0 ? keyboardHeight + 4 : 0
  const replyAccent = replyTarget?.accentColor || '#25d366'

  return (
    <View
      style={[
        styles.root,
        keyboardLiftPad > 0 ? { paddingBottom: keyboardLiftPad } : null,
      ]}
    >
      <View style={styles.composerWrap}>
        {showSchedule ? (
          <View style={styles.scheduleDrawer}>
            <ScheduleFields draft={scheduleDraft} patch={onPatchSchedule} />
          </View>
        ) : null}

        <View style={styles.composerCard}>
          {replyTarget ? (
            <ComposerReplyBar
              replyTarget={replyTarget}
              accentColor={replyAccent}
              onCancelReply={onCancelReply}
            />
          ) : null}

          <View style={styles.inputRow}>
            <TextInput
              ref={textInputRef}
              maxFontSizeMultiplier={1.15}
              style={[
                styles.input,
                { height: Math.min(Math.max(42, inputHeight), COMPOSER_MAX_HEIGHT_PX) },
              ]}
              multiline
              scrollEnabled={inputHeight > COMPOSER_MAX_HEIGHT_PX}
              placeholder="Message"
              placeholderTextColor="#8696a0"
              value={draft}
              onFocus={() => {
                if (showTray) {
                  setShowTray(false)
                }
              }}
              onChangeText={(text) => {
                onDraftChange(text)
              }}
              onContentSizeChange={(e) => {
                setInputHeight(e.nativeEvent.contentSize.height)
              }}
            />
          </View>

          <ComposerBottomBar
            showSchedule={showSchedule}
            onToggleSchedule={() => setShowSchedule((prev) => !prev)}
            canAttach={canAttach}
            showTray={showTray}
            onAttachClick={handleAttachClick}
            onOpenEmoji={onOpenEmoji}
            onOpenCamera={onOpenCamera}
            hasText={hasText}
            isSending={isSending}
            onSubmitDraft={submitDraft}
            onStartVoiceRecord={onStartVoiceRecord}
          />
        </View>
      </View>

      <ComposerAttachmentTray
        open={canAttach && showTray}
        onClose={() => setShowTray(false)}
        onSelect={handleTraySelect}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: 'transparent',
  },
  composerWrap: {
    backgroundColor: 'transparent',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  scheduleDrawer: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#202c33',
    padding: 10,
  },
  composerCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 6,
  },
  inputRow: {
    minHeight: 40,
    justifyContent: 'center',
  },
  input: {
    fontSize: 15,
    lineHeight: 20,
    color: '#e9edef',
    paddingVertical: 6,
    textAlignVertical: 'top',
  },
})
