import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { X } from 'lucide-react-native'
import type { ComposerReplyTarget } from '../../../../features/chat/message-composer.helpers'

export function ComposerReplyBar({
  replyTarget,
  accentColor,
  onCancelReply,
}: {
  replyTarget: ComposerReplyTarget
  accentColor: string
  onCancelReply?: () => void
}) {
  return (
    <View style={[styles.replyBar, { borderLeftColor: accentColor }]}>
      <View style={styles.replyBarTextCol}>
        <Text
          maxFontSizeMultiplier={1.15}
          style={[styles.replyBarAuthor, { color: accentColor }]}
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
  )
}

const styles = StyleSheet.create({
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
})
