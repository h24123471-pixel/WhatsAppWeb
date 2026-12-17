import { useEffect, useMemo } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { listChats, type ChatInfo } from '../../../../api/chat'
import { chatListQueryKey } from '../../../../features/chat/device-scope'
import { isGroupChat } from '../../../../features/chat/group-newsletter-chats.helpers'
import { connectionPlaceholder, trackedQueryFn } from '../../../../lib/private-query'
import { useConnection } from '../../../../stores/connection'
import { hasChattedActivity, sortChatsNewestFirst } from '../../../chats/direct-chats-section'
import { GroupChatRow } from './GroupChatRow'

export function GroupChatsSection({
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

  const groupChats = useMemo(() => {
    const filtered = (query.data?.data ?? []).filter(
      (chat: ChatInfo) => isGroupChat(chat) && hasChattedActivity(chat),
    )
    return sortChatsNewestFirst(filtered)
  }, [query.data?.data])

  useEffect(() => {
    onCountChange?.(groupChats.length)
  }, [groupChats.length, onCountChange])

  return (
    <View style={styles.sectionRoot}>
      <Text style={styles.sectionLabel}>Groups</Text>

      {query.isLoading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color="#25d366" />
        </View>
      ) : groupChats.length === 0 ? (
        <Text style={styles.emptyText}>No active groups yet</Text>
      ) : (
        groupChats.map((chat: ChatInfo) => (
          <GroupChatRow
            key={chat.jid}
            chat={chat}
            deviceId={deviceId}
            isActive={selectedJid === chat.jid}
            onSelect={onSelect}
          />
        ))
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
})
