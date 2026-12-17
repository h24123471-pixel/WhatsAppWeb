import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { ArrowLeft } from 'lucide-react-native'
import type { ChatInfo } from '../../../../api/chat'
import { ChatControls } from '../../../../features/chat/chat-controls'
import { chatDisplayName } from '../../../../features/chat/display-name'
import { ChatAvatar } from '../../../chats/chat-list-pane'

export function ChatsSingleChatHeader({
  chat,
  deviceId,
  onBack,
  showBackButton = true,
}: {
  chat: ChatInfo
  deviceId: string
  onBack?: () => void
  showBackButton?: boolean
}) {
  return (
    <View style={styles.singleChatBar}>
      {showBackButton && onBack ? (
        <TouchableOpacity
          style={styles.backIconBtn}
          onPress={onBack}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Back to chats"
        >
          <ArrowLeft size={18} color="#e9edef" strokeWidth={2} />
        </TouchableOpacity>
      ) : null}

      <ChatAvatar chat={chat} deviceId={deviceId} size={34} />

      <Text maxFontSizeMultiplier={1.15} style={styles.singleChatTitle} numberOfLines={1}>
        {chatDisplayName(chat)}
      </Text>

      <ChatControls chat={chat} />
    </View>
  )
}

const styles = StyleSheet.create({
  singleChatBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  backIconBtn: {
    padding: 4,
  },
  singleChatTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '600',
    color: '#e9edef',
  },
})
