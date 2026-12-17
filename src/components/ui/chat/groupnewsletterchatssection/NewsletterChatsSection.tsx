import { useEffect, useMemo } from 'react'
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { listChats, type ChatInfo } from '../../../../api/chat'
import { chatListQueryKey } from '../../../../features/chat/device-scope'
import { chatDisplayName } from '../../../../features/chat/display-name'
import {
  extractNewsletterLastMessagePreview,
  isNewsletterChat,
} from '../../../../features/chat/group-newsletter-chats.helpers'
import { connectionPlaceholder, trackedQueryFn } from '../../../../lib/private-query'
import { useConnection } from '../../../../stores/connection'
import {
  ChatAvatar,
  formatWhatsAppListTime,
  hasChattedActivity,
  sortChatsNewestFirst,
} from '../../../chats/direct-chats-section'

export function NewsletterChatsSection({
  deviceId,
  selectedJid,
  search,
  hasMedia,
  offset,
  limit,
  onSelect,
  onCountChange,
}: {
  deviceId: string
  selectedJid: string | null
  search: string
  hasMedia: boolean
  offset: number
  limit: number
  onSelect: (chat: ChatInfo) => void
  onCountChange?: (count: number) => void
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const filters = { search, hasMedia, offset }

  const query = useQuery({
    queryKey: chatListQueryKey(deviceId, filters, connectionId),
    queryFn: trackedQueryFn(connectionId, () =>
      listChats(
        {
          search: search || undefined,
          has_media: hasMedia || undefined,
          limit,
          offset,
        },
        deviceId,
      ),
    ),
    enabled: connectionId !== null,
    placeholderData: connectionPlaceholder<Awaited<ReturnType<typeof listChats>>>(connectionId),
  })

  const newsletterChats = useMemo(() => {
    const filtered = (query.data?.data ?? []).filter(
      (chat: ChatInfo) => isNewsletterChat(chat) && hasChattedActivity(chat),
    )
    return sortChatsNewestFirst(filtered)
  }, [query.data?.data])

  useEffect(() => {
    onCountChange?.(newsletterChats.length)
  }, [newsletterChats.length, onCountChange])

  return (
    <View style={styles.sectionRoot}>
      <Text style={styles.sectionLabel}>Newsletters</Text>

      {query.isLoading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color="#25d366" />
        </View>
      ) : newsletterChats.length === 0 ? (
        <Text style={styles.emptyText}>No active newsletters yet</Text>
      ) : (
        newsletterChats.map((chat: ChatInfo) => {
          const title = chatDisplayName(chat)
          const isActive = selectedJid === chat.jid
          const preview = extractNewsletterLastMessagePreview(chat)

          return (
            <TouchableOpacity
              key={chat.jid}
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
        })
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  sectionRoot: {
    flexDirection: 'column',
    gap: 4,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: '#8696a0',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  loadingRow: {
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 12,
    color: '#8696a0',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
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
