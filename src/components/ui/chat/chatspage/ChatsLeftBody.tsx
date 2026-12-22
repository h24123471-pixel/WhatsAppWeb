import { useCallback } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { MessageSquarePlus, Sparkles } from 'lucide-react-native'
import type { ChatInfo } from '../../../../api/chat'
import { ConnectedChatList } from '../../../chats/chat-list-pane'

export interface ChatsLeftBodyProps {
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
}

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
}: ChatsLeftBodyProps) {
  const handleOpenContact = useCallback(() => {
    onOpenContact?.()
  }, [onOpenContact])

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

      <View style={styles.fabStack} pointerEvents="box-none">
        <TouchableOpacity
          style={styles.secondaryFab}
          onPress={onOpenSearch}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Search"
        >
          <Sparkles size={17} color="#e9edef" strokeWidth={2} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.primaryFab}
          onPress={handleOpenContact}
          activeOpacity={0.82}
          accessibilityRole="button"
          accessibilityLabel="Start chat"
        >
          <MessageSquarePlus size={20} color="#ffffff" strokeWidth={2.2} />
          <Text maxFontSizeMultiplier={1.15} style={styles.primaryFabLabel} numberOfLines={1}>
            Chat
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
    backgroundColor: '#0b141a',
  },
  chatListScroll: {
    flex: 1,
    minHeight: 0,
  },
  chatListScrollContent: {
    paddingBottom: 112,
  },
  fabStack: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    alignItems: 'center',
    gap: 10,
  },
  secondaryFab: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#2a3942',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  primaryFab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 28,
    backgroundColor: '#00a884',
    paddingHorizontal: 16,
    height: 52,
    elevation: 6,
  },
  primaryFabLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#ffffff',
  },
})
