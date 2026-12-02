import { useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { listChats, type ChatInfo } from '../../api/chat'
import { chatListQueryKey } from './device-scope'
import { chatDisplayName } from './display-name'
import { formatDate, isZeroTime } from '../../lib/format'
import { connectionPlaceholder, trackedQueryFn } from '../../lib/private-query'
import { useConnection } from '../../stores/connection'

const PAGE_SIZE = 25

export function ChatList({
  deviceId,
  selectedJid,
  onSelect,
}: {
  deviceId: string
  selectedJid: string | null
  onSelect: (chat: ChatInfo) => void
}) {
  const connectionId = useConnection((state: { connectionId: string | null }) => state.connectionId)
  const [search, setSearch] = useState('')
  const [hasMedia, setHasMedia] = useState(false)
  const [offset, setOffset] = useState(0)
  const filters = { search, hasMedia, offset }

  const query = useQuery({
    queryKey: chatListQueryKey(deviceId, filters, connectionId),
    queryFn: trackedQueryFn(connectionId, () =>
      listChats(
        {
          search: search || undefined,
          has_media: hasMedia || undefined,
          limit: PAGE_SIZE,
          offset,
        },
        deviceId,
      ),
    ),
    enabled: connectionId !== null,
    placeholderData: connectionPlaceholder<Awaited<ReturnType<typeof listChats>>>(connectionId),
  })

  const chats = query.data?.data ?? []
  const total = query.data?.pagination.total ?? 0
  const canPrev = offset > 0
  const canNext = offset + PAGE_SIZE < total

  return (
    <View style={styles.container}>
      <View style={styles.filterGroup}>
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search chats"
            placeholderTextColor="#8696a0"
            value={search}
            onChangeText={(value) => {
              setSearch(value)
              setOffset(0)
            }}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        <View style={styles.switchRow}>
          <Switch
            value={hasMedia}
            onValueChange={(value) => {
              setHasMedia(value)
              setOffset(0)
            }}
            trackColor={{ false: '#2a3942', true: '#128c7e' }}
            thumbColor={hasMedia ? '#25d366' : '#8696a0'}
          />
          <Text style={styles.switchLabel}>With media only</Text>
        </View>
      </View>

      <View style={styles.listWrapper}>
        {query.isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="small" color="#25d366" />
          </View>
        ) : chats.length === 0 ? (
          <View style={styles.centerState}>
            <Text style={styles.emptyText}>No chats found</Text>
          </View>
        ) : (
          <FlatList
            data={chats}
            keyExtractor={(item) => item.jid}
            renderItem={({ item, index }) => {
              const isSelected = selectedJid === item.jid
              const displayName = chatDisplayName(item)
              const subtitle = isZeroTime(item.last_message_time)
                ? item.jid
                : formatDate(item.last_message_time)

              return (
                <TouchableOpacity
                  style={[
                    styles.chatItem,
                    index > 0 && styles.chatItemBorder,
                    isSelected && styles.chatItemSelected,
                  ]}
                  onPress={() => onSelect(item)}
                  activeOpacity={0.75}
                >
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{displayName.slice(0, 1).toUpperCase()}</Text>
                  </View>
                  <View style={styles.chatMeta}>
                    <Text style={styles.chatName} numberOfLines={1} ellipsizeMode="tail">
                      {displayName}
                    </Text>
                    <Text style={styles.chatSubtitle} numberOfLines={1} ellipsizeMode="tail">
                      {subtitle}
                    </Text>
                  </View>
                </TouchableOpacity>
              )
            }}
          />
        )}
      </View>

      <View style={styles.footer}>
        <Text style={styles.totalText}>{total} chats</Text>
        <View style={styles.pagination}>
          <TouchableOpacity
            style={[styles.pageBtn, !canPrev && styles.btnDisabled]}
            disabled={!canPrev}
            onPress={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
            activeOpacity={0.8}
          >
            <Text style={styles.pageBtnText}>Prev</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pageBtn, !canNext && styles.btnDisabled]}
            disabled={!canNext}
            onPress={() => setOffset(offset + PAGE_SIZE)}
            activeOpacity={0.8}
          >
            <Text style={styles.pageBtnText}>Next</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'column',
    gap: 12,
    backgroundColor: '#0b141a',
  },
  filterGroup: {
    flexDirection: 'column',
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 10,
  },
  searchIcon: {
    fontSize: 14,
  },
  searchInput: {
    flex: 1,
    color: '#e9edef',
    fontSize: 14,
    paddingVertical: 9,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switchLabel: {
    fontSize: 13,
    color: '#8696a0',
  },
  listWrapper: {
    flex: 1,
    minHeight: 0,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    overflow: 'hidden',
  },
  centerState: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: '#8696a0',
  },
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  chatItemBorder: {
    borderTopWidth: 1,
    borderTopColor: '#222e35',
  },
  chatItemSelected: {
    backgroundColor: '#202c33',
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#25d366',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#25d366',
  },
  chatMeta: {
    flex: 1,
    flexDirection: 'column',
    gap: 2,
  },
  chatName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#e9edef',
  },
  chatSubtitle: {
    fontSize: 12,
    color: '#8696a0',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalText: {
    fontSize: 12,
    color: '#8696a0',
  },
  pagination: {
    flexDirection: 'row',
    gap: 8,
  },
  pageBtn: {
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  pageBtnText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#e9edef',
  },
})
