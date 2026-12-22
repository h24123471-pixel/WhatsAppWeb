import { useCallback, useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import type { ChatInfo } from '../../../../api/chat'
import { ChatsHeaderBar } from '../../../shared/chats-header-bar'
import {
  WhatsAppBottomNav,
  type WhatsAppNavTab,
} from '../../../shared/whatsapp-bottom-nav'
import { ChatsLeftBody } from '../chatspage/ChatsLeftBody'

export interface ChatLeftPaneProps {
  deviceId: string
  selectedJid: string | null
  onSelectChat: (chat: ChatInfo) => void
  showSearch: boolean
  onToggleSearch: () => void
  onOpenSearch: () => void
  onOpenContact?: () => void
  selectedJids: string[]
  onToggleSelect: (jid: string) => void
  onClearSelection: () => void
  pinnedMap: Record<string, boolean>
  archivedJids: Record<string, boolean>
  localUnread: Record<string, number>
  onClearUnread?: (jid: string) => void
  viewingArchived: boolean
  onEnterArchived: () => void
  onExitArchived: () => void
  onArchivedCountChange: (count: number) => void
  isActing: boolean
  onPinSelected: (pinned: boolean) => void
  onArchiveToggleSelected: () => void
  onNavigateProfile: (menuRoute: string) => void
  chatsUnreadCount: number
  onNavigateTab?: (tab: WhatsAppNavTab) => void
  topTabs?: boolean
}

export function ChatLeftPane({
  deviceId,
  selectedJid,
  onSelectChat,
  showSearch,
  onToggleSearch,
  onOpenSearch,
  onOpenContact,
  selectedJids,
  onToggleSelect,
  onClearSelection,
  pinnedMap,
  archivedJids,
  localUnread,
  onClearUnread,
  viewingArchived,
  onEnterArchived,
  onExitArchived,
  onArchivedCountChange,
  isActing,
  onPinSelected,
  onArchiveToggleSelected,
  onNavigateProfile,
  chatsUnreadCount,
  onNavigateTab,
  topTabs = true,
}: ChatLeftPaneProps) {
  const anySelectedPinned = useMemo(
    () => selectedJids.some((jid) => Boolean(pinnedMap[jid])),
    [selectedJids, pinnedMap],
  )

  const handleSelectTab = useCallback(
    (tab: WhatsAppNavTab) => {
      onNavigateTab?.(tab)
    },
    [onNavigateTab],
  )

  const navBar = useMemo(
    () => (
      <WhatsAppBottomNav
        activeTab="chats"
        chatsUnreadCount={chatsUnreadCount}
        variant={topTabs ? 'top' : 'bottom'}
        onSelectTab={handleSelectTab}
      />
    ),
    [chatsUnreadCount, handleSelectTab, topTabs],
  )

  return (
    <View style={styles.paneRoot}>
      <ChatsHeaderBar
        deviceId={deviceId}
        selectedCount={selectedJids.length}
        anySelectedPinned={anySelectedPinned}
        viewingArchived={viewingArchived}
        showSearch={showSearch}
        isActing={isActing}
        onClearSelection={onClearSelection}
        onPinSelected={onPinSelected}
        onArchiveToggleSelected={onArchiveToggleSelected}
        onExitArchived={onExitArchived}
        onToggleSearch={onToggleSearch}
        onNavigateProfile={onNavigateProfile}
      />

      {topTabs ? navBar : null}

      <View style={styles.bodyWrap}>
        <ChatsLeftBody
          deviceId={deviceId}
          selectedJid={selectedJid}
          onSelectChat={onSelectChat}
          showSearch={showSearch}
          onOpenSearch={onOpenSearch}
          onOpenContact={onOpenContact}
          selectedJids={selectedJids}
          onToggleSelect={onToggleSelect}
          pinnedMap={pinnedMap}
          archivedJids={archivedJids}
          localUnread={localUnread}
          onClearUnread={onClearUnread}
          viewingArchived={viewingArchived}
          onOpenArchived={onEnterArchived}
          onArchivedCountChange={onArchivedCountChange}
        />
      </View>

      {!topTabs ? navBar : null}
    </View>
  )
}

const styles = StyleSheet.create({
  paneRoot: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#0b141a',
  },
  bodyWrap: {
    flex: 1,
    minHeight: 0,
  },
})
