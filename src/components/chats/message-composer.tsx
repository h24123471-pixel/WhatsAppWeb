import { useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react'
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { Camera, Mic, Paperclip, Send, Smile, X } from 'lucide-react-native'
import {
  ComposerAttachmentTray,
  type ComposerTrayActionId,
} from './composer-attachment-tray'
import { ScheduleFields } from '../../features/send/schedule-fields'
import { useScheduleDraft } from '../../features/send/use-schedule-draft'

const COMPOSER_MAX_HEIGHT_PX = 256

// 1 = inafungua tray, 0 = haifungui tray (muonekano unabaki wa kawaida)
export const ATTACH_ENABLED: 0 | 1 = 0

export interface ComposerReplyTarget {
  id: string
  authorLabel: string
  previewText: string
  accentColor?: string
}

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
  replyTarget?: ComposerReplyTarget | null
  onCancelReply?: () => void
  onOpenEmoji?: () => void
  onAttachFile?: () => void
  onOpenCamera?: () => void
  onStartVoiceRecord?: () => void
  onSelectTrayAction?: (action: ComposerTrayActionId) => void
}

function isAttachFlagActive(flag: 0 | 1 | boolean | undefined): boolean {
  if (typeof flag === 'boolean') return flag
  if (typeof flag === 'number') return flag === 1
  return ATTACH_ENABLED === 1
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
            <View
              style={[
                styles.replyBar,
                { borderLeftColor: replyAccent },
              ]}
            >
              <View style={styles.replyBarTextCol}>
                <Text
                  maxFontSizeMultiplier={1.15}
                  style={[styles.replyBarAuthor, { color: replyAccent }]}
                  numberOfLines={1}
                >
                  {replyTarget.authorLabel}
                </Text>
                <Text
                  maxFontSizeMultiplier={1.15}
                  style={styles.replyBarBody}
                  numberOfLines={2}
                >
                  {replyTarget.previewText}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.replyCloseBtn}
                onPress={onCancelReply}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Cancel reply"
              >
                <X size={16} color="#8696a0" strokeWidth={2.2} />
              </TouchableOpacity>
            </View>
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

          <View style={styles.bottomBar}>
            <TouchableOpacity
              style={[styles.replyChip, showSchedule && styles.replyChipOpen]}
              onPress={() => setShowSchedule((prev) => !prev)}
              activeOpacity={0.75}
            >
              <Text
                maxFontSizeMultiplier={1.15}
                style={[styles.replyChipText, showSchedule && styles.replyChipTextOpen]}
              >
                My reply
              </Text>
            </TouchableOpacity>

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={styles.toolBtn}
                onPress={onOpenEmoji}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Emoji"
              >
                <Smile size={19} color="#8696a0" strokeWidth={2} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.toolBtn}
                onPress={handleAttachClick}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Attach"
                accessibilityState={{ disabled: !canAttach }}
              >
                <Paperclip
                  size={19}
                  color={canAttach && showTray ? '#25d366' : '#8696a0'}
                  strokeWidth={2}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.toolBtn}
                onPress={onOpenCamera}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Camera"
              >
                <Camera size={19} color="#8696a0" strokeWidth={2} />
              </TouchableOpacity>

              {hasText ? (
                <TouchableOpacity
                  style={[styles.sendBtn, styles.sendBtnReady]}
                  disabled={isSending}
                  onPress={submitDraft}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Send"
                >
                  {isSending ? (
                    <ActivityIndicator size="small" color="#0b141a" />
                  ) : (
                    <Send size={17} color="#0b141a" strokeWidth={2.2} />
                  )}
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.sendBtn, styles.sendBtnMic]}
                  disabled={isSending}
                  onPress={onStartVoiceRecord}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Record voice message"
                >
                  <Mic size={18} color="#e9edef" strokeWidth={2} />
                </TouchableOpacity>
              )}
            </View>
          </View>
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
  replyBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    borderLeftWidth: 4,
    borderRadius: 10,
    backgroundColor: 'rgba(11, 20, 26, 0.45)',
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 7,
  },
  replyBarTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  replyBarAuthor: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  replyBarBody: {
    fontSize: 13,
    color: '#d1d7db',
  },
  replyCloseBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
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
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  replyChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  replyChipOpen: {
    borderColor: '#25d366',
    backgroundColor: 'rgba(37, 211, 102, 0.16)',
  },
  replyChipText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#8696a0',
  },
  replyChipTextOpen: {
    color: '#25d366',
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  toolBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
  sendBtnReady: {
    backgroundColor: '#25d366',
  },
  sendBtnMic: {
    backgroundColor: '#2a3942',
  },
})
