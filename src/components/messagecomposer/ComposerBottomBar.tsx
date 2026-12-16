import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { Camera, Mic, Paperclip, Send, Smile } from 'lucide-react-native'

export function ComposerBottomBar({
  showSchedule,
  onToggleSchedule,
  canAttach,
  showTray,
  onAttachClick,
  onOpenEmoji,
  onOpenCamera,
  hasText,
  isSending,
  onSubmitDraft,
  onStartVoiceRecord,
}: {
  showSchedule: boolean
  onToggleSchedule: () => void
  canAttach: boolean
  showTray: boolean
  onAttachClick: () => void
  onOpenEmoji?: () => void
  onOpenCamera?: () => void
  hasText: boolean
  isSending: boolean
  onSubmitDraft: () => void
  onStartVoiceRecord?: () => void
}) {
  return (
    <View style={styles.bottomBar}>
      <TouchableOpacity
        style={[styles.replyChip, showSchedule && styles.replyChipOpen]}
        onPress={onToggleSchedule}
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
          onPress={onAttachClick}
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
            onPress={onSubmitDraft}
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
  )
}

const styles = StyleSheet.create({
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
