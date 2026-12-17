import { useCallback, useEffect, useState } from 'react'
import { Alert, StyleSheet, Text, View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import type { AppRoute } from '../app'
import { archiveChat, pinChat, type ChatInfo } from '../api/chat'
import { ConnectedChatList } from '../components/chats/chat-list-pane'
import { ConnectedMessageView } from '../components/chats/message-pane'
import { ChatsLeftBody } from '../components/ui/chat/chatspage/ChatsLeftBody'
import { ChatsSingleChatHeader } from '../components/ui/chat/chatspage/ChatsSingleChatHeader'
import { ChatsHeaderBar } from '../components/shared/chats-header-bar'
import { SplitScreenShell } from '../components/shared/split-screen-shell'
import { WhatsAppBottomNav, type WhatsAppNavTab } from '../components/shared/whatsapp-bottom-nav'
import {
  countOtherUnreadChats,
  invalidateChatsQueries,
  patchCachedChatEntries,
} from '../features/chat/chats-page.helpers'
import { selectedChatForDevice, type ChatSelection } from '../features/chat/device-scope'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'
import { useNetInfoOnline } from '../hooks/use-net-info-online'

export { ConnectedChatList }

interface ChatsPageProps {
  initialJid?: string
  localUnread?: Record<string, number>
  onClearUnread?: (jid: string) => void
  onNavigate?: (route: AppRoute) => void
  onOpenContact?: () => void
  onSelectChat?: (chat: ChatInfo) => void
  onNavigateTab?: (tab: WhatsAppNavTab) => void
}

function notifyUser(message: string) {
  Alert.alert('Chats', message)
}

export default function ChatsPage({
  initialJid,
  localUnread = {},
  onClearUnread,
  onNavigate,
  onOpenContact,
  onSelectChat,
  onNavigateTab,
}: ChatsPageProps) {
  const queryClient = useQueryClient()
  const device = useSelectedDevice()
  const networkOnline = useNetInfoOnline()

  const [selection, setSelection] = useState<ChatSelection | null>(null)
  const [showSearch, setShowSearch] = useState(false)
  const [selectedJids, setSelectedJids] = useState<string[]>([])
  const [pinnedMap, setPinnedMap] = useState<Record<string, boolean>>({})
  const [archivedJids, setArchivedJids] = useState<Record<string, boolean>>({})
  const [viewingArchived, setViewingArchived] = useState(false)
  const [archivedCount, setArchivedCount] = useState(0)
  const [isActing, setIsActing] = useState(false)
  const [mobileChatOpen, setMobileChatOpen] = useState(false)

  const selected = selectedChatForDevice(selection, device)

  useEffect(() => {
    if (!selected) {
      setMobileChatOpen(false)
    }
  }, [selected])

  useEffect(() => {
    if (!device) {
      setPinnedMap({})
      setArchivedJids({})
      setSelectedJids([])
      setViewingArchived(false)
      setArchivedCount(0)
      setMobileChatOpen(false)
      return
    }
    setSelectedJids([])
    setViewingArchived(false)
    setMobileChatOpen(false)
  }, [device])

  useEffect(() => {
    if (viewingArchived && archivedCount === 0) {
      setViewingArchived(false)
    }
  }, [viewingArchived, archivedCount])

  useEffect(() => {
    const jidFromProp = initialJid?.trim()
    if (!device || !jidFromProp) return
    onClearUnread?.(jidFromProp)
    setSelection((prev) => {
      if (prev?.deviceId === device && prev.chat.jid === jidFromProp) return prev
      return {
        deviceId: device,
        chat: {
          jid: jidFromProp,
          name: jidFromProp.split('@')[0]?.split(':')[0] || jidFromProp,
          last_message_time: '',
        } as ChatInfo,
      }
    })
  }, [device, initialJid, onClearUnread])

  const handleSelect = useCallback(
    (chat: ChatInfo) => {
      if (!device) return
      onClearUnread?.(chat.jid)
      setSelection({ deviceId: device, chat })
      setMobileChatOpen(true)
      onSelectChat?.(chat)
    },
    [device, onClearUnread, onSelectChat],
  )

  const handleOpenActiveChats = useCallback(() => {
    setSelectedJids([])
    setViewingArchived(false)
    setShowSearch(false)
    setMobileChatOpen(false)
    onNavigateTab?.('chats')
  }, [onNavigateTab])

  const handleToggleSelect = useCallback((jid: string) => {
    setSelectedJids((prev) =>
      prev.includes(jid) ? prev.filter((item) => item !== jid) : [...prev, jid],
    )
  }, [])

  const clearSelection = useCallback(() => {
    setSelectedJids([])
  }, [])

  const handlePinSelected = async (pinned: boolean) => {
    if (!device || selectedJids.length === 0 || isActing) return
    setIsActing(true)
    try {
      if (networkOnline) {
        await Promise.all(selectedJids.map((jid) => pinChat(jid, pinned)))
      }
      setPinnedMap((prev) => {
        const next = { ...prev }
        for (const jid of selectedJids) {
          if (pinned) {
            next[jid] = true
          } else {
            delete next[jid]
          }
        }
        return next
      })
      patchCachedChatEntries(queryClient, device, selectedJids, { pinned, is_pinned: pinned })
      notifyUser(pinned ? 'Chat pinned' : 'Chat unpinned')
      invalidateChatsQueries(queryClient, networkOnline)
      clearSelection()
    } catch (err) {
      notifyUser(err instanceof Error ? err.message : 'Failed to update pin status')
    } finally {
      setIsActing(false)
    }
  }

  const handleArchiveToggleSelected = async () => {
    if (!device || selectedJids.length === 0 || isActing) return
    const nextArchived = !viewingArchived
    setIsActing(true)
    try {
      if (networkOnline) {
        await Promise.all(selectedJids.map((jid) => archiveChat(jid, nextArchived)))
      }
      setArchivedJids((prev) => {
        const next = { ...prev }
        for (const jid of selectedJids) {
          next[jid] = nextArchived
        }
        return next
      })
      patchCachedChatEntries(queryClient, device, selectedJids, {
        archived: nextArchived,
        is_archived: nextArchived,
      })
      if (selected && selectedJids.includes(selected.jid)) {
        setSelection(null)
        setMobileChatOpen(false)
      }
      notifyUser(nextArchived ? 'Chat archived' : 'Chat unarchived')
      invalidateChatsQueries(queryClient, networkOnline)
      clearSelection()
    } catch (err) {
      notifyUser(
        err instanceof Error
          ? err.message
          : nextArchived
            ? 'Failed to archive chat'
            : 'Failed to unarchive chat',
      )
    } finally {
      setIsActing(false)
    }
  }

  const handleProfileMenuNavigate = useCallback(
    (menuRoute: string) => {
      if (menuRoute === '/account') {
        onNavigate?.('account')
      } else if (menuRoute === '/scheduled') {
        onNavigate?.('scheduled')
      } else if (menuRoute === '/settings') {
        onNavigate?.('settings')
      } else if (menuRoute.startsWith('/contact')) {
        onNavigate?.('contact')
      }
    },
    [onNavigate],
  )

  if (!device) {
    return (
      <View style={styles.guardRoot}>
        <DeviceGuard />
      </View>
    )
  }

  const anySelectedPinned = selectedJids.some((jid) => Boolean(pinnedMap[jid]))
  const chatsUnreadCount = countOtherUnreadChats(localUnread, selected?.jid)

  const singleChatHeader = selected ? (
    <ChatsSingleChatHeader
      chat={selected}
      deviceId={device}
      onBack={() => setMobileChatOpen(false)}
      showBackButton
    />
  ) : undefined

  const dualChatHeader = selected ? (
    <ChatsSingleChatHeader
      chat={selected}
      deviceId={device}
      showBackButton={false}
    />
  ) : undefined

  const leftHeader = (
    <ChatsHeaderBar
      deviceId={device}
      selectedCount={selectedJids.length}
      anySelectedPinned={anySelectedPinned}
      viewingArchived={viewingArchived}
      showSearch={showSearch}
      isActing={isActing}
      onClearSelection={clearSelection}
      onPinSelected={(pinned) => void handlePinSelected(pinned)}
      onArchiveToggleSelected={() => void handleArchiveToggleSelected()}
      onExitArchived={() => {
        clearSelection()
        setViewingArchived(false)
      }}
      onToggleSearch={() => setShowSearch((prev) => !prev)}
      onNavigateProfile={handleProfileMenuNavigate}
    />
  )

  const leftBody = (
    <ChatsLeftBody
      deviceId={device}
      selectedJid={selected?.jid ?? null}
      onSelectChat={handleSelect}
      showSearch={showSearch}
      onOpenSearch={() => setShowSearch(true)}
      onOpenContact={onOpenContact}
      selectedJids={selectedJids}
      onToggleSelect={handleToggleSelect}
      pinnedMap={pinnedMap}
      archivedJids={archivedJids}
      localUnread={localUnread}
      onClearUnread={onClearUnread}
      viewingArchived={viewingArchived}
      onOpenArchived={() => {
        clearSelection()
        setViewingArchived(true)
      }}
      onArchivedCountChange={setArchivedCount}
    />
  )

  const rightContent = selected ? (
    <ConnectedMessageView
      key={`${device}:${selected.jid}`}
      chat={selected}
      deviceId={device}
      onOpenActiveChats={handleOpenActiveChats}
      hideHeaderBar={mobileChatOpen || Boolean(selected)}
    />
  ) : (
    <View style={styles.emptyConversation}>
      <Text maxFontSizeMultiplier={1.15} style={styles.emptyConversationText}>
        Select a conversation from the list on the left
      </Text>
    </View>
  )

  return (
    <SplitScreenShell
      leftHeader={leftHeader}
      leftBody={leftBody}
      rightContent={rightContent}
      dualScreenHeader={dualChatHeader}
      showSingleDetail={mobileChatOpen && Boolean(selected)}
      singleDetailHeader={singleChatHeader}
      cardConfig={{
        cardBorderWidth: 0,
        cardBorderRadius: 0,
      }}
      leftBottomNav={
        <WhatsAppBottomNav
          activeTab="chats"
          chatsUnreadCount={chatsUnreadCount}
          onSelectTab={(tab) => onNavigateTab?.(tab)}
        />
      }
    />
  )
}

const styles = StyleSheet.create({
  guardRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
    paddingHorizontal: 14,
    paddingVertical: 24,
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
