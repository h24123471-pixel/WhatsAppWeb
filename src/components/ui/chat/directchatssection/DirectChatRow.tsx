import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import type { ChatInfo } from '../../../../api/chat'
import {
  formatWhatsAppListTime,
  getChatUnreadCount,
} from '../../../../features/chat/direct-chats.helpers'
import { chatDisplayName } from '../../../../features/chat/display-name'
import { ChatAvatar } from './DirectChatAvatar'

export function DirectChatRow({
  chat,
  deviceId,
  isActive,
  isMarkedRead,
  onSelect,
}: {
  chat: ChatInfo
  deviceId: string
  isActive: boolean
  isMarkedRead: boolean
  onSelect: (chat: ChatInfo) => void
}) {
  const title = chatDisplayName(chat)
  const rawUnread = getChatUnreadCount(chat)
  const unreadCount = isActive || isMarkedRead ? 0 : rawUnread
  const hasUnread = unreadCount > 0
  const raw = chat as ChatInfo & { last_message_text?: string }
  const preview = raw.last_message_text?.trim() || ''

  return (
    <TouchableOpacity
      style={[styles.chatRow, isActive && styles.chatRowActive]}
      onPress={() => onSelect(chat)}
      activeOpacity={0.75}
    >
      <ChatAvatar chat={chat} deviceId={deviceId} size={42} />

      <View style={styles.chatInfo}>
        <View style={styles.chatTop}>
          <Text maxFontSizeMultiplier={1.15} style={styles.chatName} numberOfLines={1}>
            {title}
          </Text>
          <Text
            maxFontSizeMultiplier={1.15}
            style={[styles.chatTime, hasUnread && styles.chatTimeUnread]}
            numberOfLines={1}
          >
            {formatWhatsAppListTime(chat.last_message_time)}
          </Text>
        </View>

        <View style={styles.chatBottom}>
          <Text maxFontSizeMultiplier={1.15} style={styles.chatPreview} numberOfLines={1}>
            {preview || ' '}
          </Text>
          {hasUnread ? (
            <View style={styles.unreadBadge}>
              <Text maxFontSizeMultiplier={1.15} style={styles.unreadBadgeText}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  chatRowActive: {
    backgroundColor: '#202c33',
  },
  chatInfo: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  chatTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chatName: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '500',
    color: '#e9edef',
  },
  chatTime: {
    fontSize: 11.5,
    color: '#8696a0',
  },
  chatTimeUnread: {
    color: '#25d366',
    fontWeight: '600',
  },
  chatBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chatPreview: {
    flex: 1,
    fontSize: 12.5,
    color: '#8696a0',
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: '#25d366',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0b141a',
  },
})
