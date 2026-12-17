import { useMemo, useRef } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { Pin } from 'lucide-react-native'
import { getChatMessages, type ChatInfo } from '../../../../api/chat'
import {
  extractChatListPreview,
  formatMessageWithSender,
  formatPreviewKind,
  formatWhatsAppListTime,
  isGroupJid,
} from '../../../../features/chat/chat-list.helpers'
import { chatDisplayName } from '../../../../features/chat/display-name'
import { useNetInfoOnline } from '../../../../hooks/use-net-info-online'
import { trackedQueryFn } from '../../../../lib/private-query'
import { useConnection } from '../../../../stores/connection'
import { ChatAvatar } from './ChatAvatar'

export function ChatListRow({
  chat,
  deviceId,
  isActive,
  isMarkedRead,
  localUnreadCount,
  freshIncomingAt,
  nowMs,
  isSelected,
  isPinned,
  selectionMode,
  onSelect,
  onToggleSelect,
}: {
  chat: ChatInfo
  deviceId: string
  isActive: boolean
  isMarkedRead: boolean
  localUnreadCount: number
  freshIncomingAt?: number
  nowMs: number
  isSelected: boolean
  isPinned: boolean
  selectionMode: boolean
  onSelect: (chat: ChatInfo) => void
  onToggleSelect: (jid: string) => void
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const title = chatDisplayName(chat)
  const baseInfo = useMemo(() => extractChatListPreview(chat), [chat])
  const unreadCount = isActive || isMarkedRead ? 0 : Math.max(0, localUnreadCount)
  const hasUnread = unreadCount > 0
  const longPressLockUntilRef = useRef<number>(0)

  const latestMsgQuery = useQuery({
    queryKey: ['chat-last-sender-preview', deviceId, chat.jid, chat.last_message_time, connectionId],
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(chat.jid, { limit: 1 }, deviceId),
    ),
    enabled: connectionId !== null && baseInfo.needsMessageLookup && networkOnline,
    networkMode: 'offlineFirst',
    retry: false,
    staleTime: 60_000,
    gcTime: 24 * 60 * 60_000,
  })

  const latestMsg = latestMsgQuery.data?.data?.[0]
  const fallbackPreview = latestMsg
    ? isGroupJid(chat.jid)
      ? formatMessageWithSender(latestMsg)
      : formatPreviewKind(latestMsg.content, latestMsg.media_type)
    : ''
  const preview =
    (baseInfo.needsMessageLookup ? fallbackPreview : baseInfo.preview) || baseInfo.preview

  const handleLongPress = () => {
    longPressLockUntilRef.current = Date.now() + 750
    if (!isSelected) {
      onToggleSelect(chat.jid)
    }
  }

  const handlePress = () => {
    if (Date.now() < longPressLockUntilRef.current) {
      return
    }
    if (selectionMode) {
      onToggleSelect(chat.jid)
      return
    }
    onSelect(chat)
  }

  return (
    <TouchableOpacity
      style={[
        styles.chatRow,
        isActive && !selectionMode && styles.chatRowActive,
        isSelected && styles.chatRowSelected,
      ]}
      onPress={handlePress}
      onLongPress={handleLongPress}
      delayLongPress={450}
      activeOpacity={0.75}
    >
      <ChatAvatar chat={chat} deviceId={deviceId} size={42} selected={isSelected} />

      <View style={styles.chatInfo}>
        <View style={styles.chatTop}>
          <Text style={[styles.chatName, hasUnread && styles.chatNameUnread]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.chatTime, hasUnread && styles.chatTimeUnread]} numberOfLines={1}>
            {formatWhatsAppListTime(chat.last_message_time, freshIncomingAt, nowMs)}
          </Text>
        </View>

        <View style={styles.chatBottom}>
          <Text style={[styles.chatPreview, hasUnread && styles.chatPreviewUnread]} numberOfLines={1}>
            {preview || ' '}
          </Text>
          <View style={styles.chatBadges}>
            {isPinned ? <Pin size={13} color="#8696a0" strokeWidth={2} /> : null}
            {hasUnread ? (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadBadgeText}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Text>
              </View>
            ) : null}
          </View>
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(233, 237, 239, 0.04)',
  },
  chatRowActive: {
    backgroundColor: '#202c33',
  },
  chatRowSelected: {
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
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
    fontSize: 15,
    fontWeight: '500',
    color: '#e9edef',
  },
  chatNameUnread: {
    fontWeight: '700',
    color: '#ffffff',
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
    fontSize: 13,
    color: '#8696a0',
  },
  chatPreviewUnread: {
    color: '#e9edef',
    fontWeight: '500',
  },
  chatBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
