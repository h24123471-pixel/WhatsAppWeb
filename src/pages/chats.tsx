import { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, StyleSheet, View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import type { AppRoute } from '../app'
import { archiveChat, pinChat, type ChatInfo } from '../api/chat'
import { ConnectedChatList } from '../components/chats/chat-list-pane'
import { ChatLeftPane } from '../components/ui/chat/chatlistpane/ChatLeftPane'
import { ChatsRightPane } from '../components/ui/chat/chatlistpane/ChatsRightPane'
import { ChatsSingleChatHeader } from '../components/ui/chat/chatspage/ChatsSingleChatHeader'
import {
  SplitScreenShell,
  type ShellCardStyleConfig,
} from '../components/shared/split-screen-shell'
import { type WhatsAppNavTab } from '../components/shared/whatsapp-bottom-nav'
import {
  countOtherUnreadChats,
  invalidateChatsQueries,
  patchCachedChatEntries,
} from '../features/chat/chats-page.helpers'
import { selectedChatForDevice, type ChatSelection } from '../features/chat/device-scope'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'
import { useNetInfoOnline } from '../hooks/use-net-info-online'
import {
  inferProfileKind,
  loadStoredProfiles,
  upsertProfileLocal,
} from '../lib/profile-sync'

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

const CHATS_SHELL_CARD_CONFIG: Partial<ShellCardStyleConfig> = {
  cardBorderWidth: 0,
  cardBorderRadius: 0,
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
    void loadStoredProfiles(device)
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
    const fallbackName = jidFromProp.split('@')[0]?.split(':')[0] || jidFromProp
    upsertProfileLocal(device, {
      jid: jidFromProp,
      kind: inferProfileKind(jidFromProp),
      name: fallbackName,
    })
    setSelection((prev) => {
      if (prev?.deviceId === device && prev.chat.jid === jidFromProp) return prev
      return {
        deviceId: device,
        chat: {
          jid: jidFromProp,
          name: fallbackName,
          last_message_time: '',
        } as ChatInfo,
      }
    })
  }, [device, initialJid, onClearUnread])

  const handleSelect = useCallback(
    (chat: ChatInfo) => {
      if (!device) return
      onClearUnread?.(chat.jid)
      const chatWithAvatar = chat as ChatInfo & {
        avatar_url?: string
        profile_pic_url?: string
      }
      upsertProfileLocal(device, {
        jid: chat.jid,
        kind: inferProfileKind(chat.jid),
        name: chat.name,
        avatarUrl: chatWithAvatar.avatar_url || chatWithAvatar.profile_pic_url,
      })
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

  const handleBackSingleChat = useCallback(() => {
    setMobileChatOpen(false)
  }, [])

  const handleToggleSearch = useCallback(() => {
    setShowSearch((prev) => !prev)
  }, [])

  const handleOpenSearch = useCallback(() => {
    setShowSearch(true)
  }, [])

  const handleToggleSelect = useCallback((jid: string) => {
    setSelectedJids((prev) =>
      prev.includes(jid) ? prev.filter((item) => item !== jid) : [...prev, jid],
    )
  }, [])

  const clearSelection = useCallback(() => {
    setSelectedJids([])
  }, [])

  const handleEnterArchived = useCallback(() => {
    clearSelection()
    setViewingArchived(true)
  }, [clearSelection])

  const handleExitArchived = useCallback(() => {
    clearSelection()
    setViewingArchived(false)
  }, [clearSelection])

  const handlePinSelected = useCallback(
    async (pinned: boolean) => {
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
    },
    [clearSelection, device, isActing, networkOnline, queryClient, selectedJids],
  )

  const handleArchiveToggleSelected = useCallback(async () => {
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
  }, [clearSelection, device, isActing, networkOnline, queryClient, selected, selectedJids, viewingArchived])

  const handlePinSelectedSync = useCallback(
    (pinned: boolean) => {
      void handlePinSelected(pinned)
    },
    [handlePinSelected],
  )

  const handleArchiveToggleSync = useCallback(() => {
    void handleArchiveToggleSelected()
  }, [handleArchiveToggleSelected])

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

  const chatsUnreadCount = useMemo(
    () => countOtherUnreadChats(localUnread, selected?.jid),
    [localUnread, selected?.jid],
  )

  const singleChatHeader = useMemo(() => {
    if (!device || !selected) return undefined
    return (
      <ChatsSingleChatHeader
        chat={selected}
        deviceId={device}
        onBack={handleBackSingleChat}
      />
    )
  }, [device, handleBackSingleChat, selected])

  const leftPane = useMemo(() => {
    if (!device) return null
    return (
      <ChatLeftPane
        deviceId={device}
        selectedJid={selected?.jid ?? null}
        onSelectChat={handleSelect}
        showSearch={showSearch}
        onToggleSearch={handleToggleSearch}
        onOpenSearch={handleOpenSearch}
        onOpenContact={onOpenContact}
        selectedJids={selectedJids}
        onToggleSelect={handleToggleSelect}
        onClearSelection={clearSelection}
        pinnedMap={pinnedMap}
        archivedJids={archivedJids}
        localUnread={localUnread}
        onClearUnread={onClearUnread}
        viewingArchived={viewingArchived}
        onEnterArchived={handleEnterArchived}
        onExitArchived={handleExitArchived}
        onArchivedCountChange={setArchivedCount}
        isActing={isActing}
        onPinSelected={handlePinSelectedSync}
        onArchiveToggleSelected={handleArchiveToggleSync}
        onNavigateProfile={handleProfileMenuNavigate}
        chatsUnreadCount={chatsUnreadCount}
        onNavigateTab={onNavigateTab}
        topTabs
      />
    )
  }, [
    archivedJids,
    chatsUnreadCount,
    clearSelection,
    device,
    handleArchiveToggleSync,
    handleEnterArchived,
    handleExitArchived,
    handleOpenSearch,
    handlePinSelectedSync,
    handleProfileMenuNavigate,
    handleSelect,
    handleToggleSearch,
    handleToggleSelect,
    isActing,
    localUnread,
    onClearUnread,
    onNavigateTab,
    onOpenContact,
    pinnedMap,
    selected?.jid,
    selectedJids,
    showSearch,
    viewingArchived,
  ])

  const rightContent = useMemo(() => {
    if (!device) return null
    return (
      <ChatsRightPane
        deviceId={device}
        selectedChat={selected}
        mobileChatOpen={mobileChatOpen}
        onOpenActiveChats={handleOpenActiveChats}
      />
    )
  }, [device, handleOpenActiveChats, mobileChatOpen, selected])

  if (!device) {
    return (
      <View style={styles.guardRoot}>
        <DeviceGuard />
      </View>
    )
  }

  return (
    <SplitScreenShell
      leftHeader={null}
      leftBody={leftPane}
      rightContent={rightContent}
      showSingleDetail={mobileChatOpen && Boolean(selected)}
      singleDetailHeader={singleChatHeader}
      cardConfig={CHATS_SHELL_CARD_CONFIG}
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
})
