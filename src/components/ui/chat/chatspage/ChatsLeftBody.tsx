import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { MessageSquarePlus, Sparkles } from 'lucide-react-native'
import type { ChatInfo } from '../../../../api/chat'
import { ConnectedChatList } from '../../../chats/chat-list-pane'

export function ChatsLeftBody({
  deviceId,
  selectedJid,
  onSelectChat,
  showSearch,
  onOpenSearch,
  onOpenContact,
  selectedJids,
  onToggleSelect,
  pinnedMap,
  archivedJids,
  localUnread,
  onClearUnread,
  viewingArchived,
  onOpenArchived,
  onArchivedCountChange,
}: {
  deviceId: string
  selectedJid: string | null
  onSelectChat: (chat: ChatInfo) => void
  showSearch: boolean
  onOpenSearch: () => void
  onOpenContact?: () => void
  selectedJids: string[]
  onToggleSelect: (jid: string) => void
  pinnedMap: Record<string, boolean>
  archivedJids: Record<string, boolean>
  localUnread: Record<string, number>
  onClearUnread?: (jid: string) => void
  viewingArchived: boolean
  onOpenArchived: () => void
  onArchivedCountChange: (count: number) => void
}) {
  return (
    <View style={styles.leftBodyWrap}>
      <ScrollView
        style={styles.chatListScroll}
        contentContainerStyle={styles.chatListScrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
      >
        <ConnectedChatList
          key={`chats:${deviceId}`}
          deviceId={deviceId}
          selectedJid={selectedJid}
          onSelect={onSelectChat}
          showSearch={showSearch}
          selectedJids={selectedJids}
          onToggleSelect={onToggleSelect}
          pinnedMap={pinnedMap}
          archivedJids={archivedJids}
          localUnread={localUnread}
          onClearUnread={onClearUnread}
          viewingArchived={viewingArchived}
          onOpenArchived={onOpenArchived}
          onArchivedCountChange={onArchivedCountChange}
        />
      </ScrollView>

      <View style={styles.fabRow}>
        <TouchableOpacity
          style={styles.searchFab}
          onPress={onOpenSearch}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Search"
        >
          <Sparkles size={16} color="#25d366" strokeWidth={2} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.startChatFab}
          onPress={() => onOpenContact?.()}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          <MessageSquarePlus size={15} color="#0b141a" strokeWidth={2.2} />
          <Text maxFontSizeMultiplier={1.15} style={styles.startChatText} numberOfLines={1}>
            Start chat
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  leftBodyWrap: {
    flex: 1,
    minHeight: 0,
    position: 'relative',
  },
  chatListScroll: {
    flex: 1,
    minHeight: 0,
  },
  chatListScrollContent: {
    paddingBottom: 86,
  },
  fabRow: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    flexWrap: 'wrap',
  },
  searchFab: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#2a3942',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startChatFab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: '#25d366',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  startChatText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0b141a',
  },
})
