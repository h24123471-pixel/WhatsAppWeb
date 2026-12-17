import { useMemo } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { getChatMessages, type ChatInfo } from '../../../../api/chat'
import { chatDisplayName } from '../../../../features/chat/display-name'
import {
  extractFallbackFromMessage,
  extractGroupLastMessagePreview,
} from '../../../../features/chat/group-newsletter-chats.helpers'
import { connectionPlaceholder, trackedQueryFn } from '../../../../lib/private-query'
import { useConnection } from '../../../../stores/connection'
import { ChatAvatar, formatWhatsAppListTime } from '../../../chats/direct-chats-section'

export function GroupChatRow({
  chat,
  deviceId,
  isActive,
  onSelect,
}: {
  chat: ChatInfo
  deviceId: string
  isActive: boolean
  onSelect: (chat: ChatInfo) => void
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const title = chatDisplayName(chat)
  const basePreview = useMemo(() => extractGroupLastMessagePreview(chat), [chat])

  const latestMsgQuery = useQuery({
    queryKey: ['group-last-sender-preview', deviceId, chat.jid, chat.last_message_time, connectionId],
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(chat.jid, { limit: 1 }, deviceId),
    ),
    enabled: connectionId !== null && !basePreview.hasSender,
    retry: false,
    staleTime: 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getChatMessages>>>(connectionId),
  })

  const latestMsg = latestMsgQuery.data?.data?.[0]
  const preview =
    (basePreview.hasSender ? basePreview.preview : extractFallbackFromMessage(latestMsg)) ||
    basePreview.preview

  return (
    <TouchableOpacity
      style={[styles.chatRow, isActive && styles.chatRowActive]}
      onPress={() => onSelect(chat)}
      activeOpacity={0.75}
    >
      <ChatAvatar chat={chat} deviceId={deviceId} size={42} />

      <View style={styles.chatInfo}>
        <View style={styles.chatTop}>
          <Text style={styles.chatName} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.chatTime} numberOfLines={1}>
            {formatWhatsAppListTime(chat.last_message_time)}
          </Text>
        </View>
        {preview ? (
          <Text style={styles.chatPreview} numberOfLines={1}>
            {preview}
          </Text>
        ) : null}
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
  chatPreview: {
    fontSize: 12.5,
    color: '#8696a0',
  },
})
