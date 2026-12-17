import { StyleSheet, Text, View } from 'react-native'
import type { ChatInfo } from '../../../../api/chat'
import { ConnectedMessageView } from '../../../chats/message-pane'
import { ChatsDetailHeader } from './ChatsDetailHeader'

export interface ChatsRightPaneProps {
  deviceId: string
  selectedChat: ChatInfo | null
  mobileChatOpen: boolean
  onOpenActiveChats: () => void
}

export function ChatsRightPane({
  deviceId,
  selectedChat,
  mobileChatOpen,
  onOpenActiveChats,
}: ChatsRightPaneProps) {
  if (!selectedChat) {
    return (
      <View style={styles.emptyConversation}>
        <Text maxFontSizeMultiplier={1.15} style={styles.emptyConversationText}>
          Select a conversation from the list on the left
        </Text>
      </View>
    )
  }

  return (
    <View style={styles.paneRoot}>
      <ChatsDetailHeader
        chat={selectedChat}
        deviceId={deviceId}
        showBackButton={false}
      />
      <View style={styles.messageWrap}>
        <ConnectedMessageView
          key={`${deviceId}:${selectedChat.jid}`}
          chat={selectedChat}
          deviceId={deviceId}
          onOpenActiveChats={onOpenActiveChats}
          hideHeaderBar={mobileChatOpen || Boolean(selectedChat)}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  paneRoot: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#0b141a',
  },
  messageWrap: {
    flex: 1,
    minHeight: 0,
  },
  emptyConversation: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  emptyConversationText: {
    fontSize: 12.5,
    color: '#8696a0',
    textAlign: 'center',
  },
})
