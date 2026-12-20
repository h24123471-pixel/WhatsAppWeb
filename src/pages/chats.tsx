import { useCallback, useEffect, useState } from 'react'
import { Alert, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQueryClient } from '@tanstack/react-query'
import type { AppRoute } from '../app'
import { archiveChat, pinChat, type ChatInfo } from '../api/chat'
import { ConnectedChatList } from '../components/chats/chat-list-pane'
import { ChatLeftPane } from '../components/ui/chat/chatlistpane/ChatLeftPane'
import { ChatsRightPane } from '../components/ui/chat/chatlistpane/ChatsRightPane'
import { ChatsSingleChatHeader } from '../components/ui/chat/chatspage/ChatsSingleChatHeader'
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
  const insets = useSafeAreaInsets()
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
  const [chatScreenOpen, setChatScreenOpen] = useState(false)

  const selected = selectedChatForDevice(selection, device)

  useEffect(() => {
    if (!selected) {
      setChatScreenOpen(false)
    }
  }, [selected])

  useEffect(() => {
    if (!device) {
      setPinnedMap({})
      setArchivedJids({})
      setSelectedJids([])
      setViewingArchived(false)
      setArchivedCount(0)
      setChatScreenOpen(false)
      return
    }
    setSelectedJids([])
    setViewingArchived(false)
    setChatScreenOpen(false)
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
      setChatScreenOpen(true)
      onSelectChat?.(chat)
    },
    [device, onClearUnread, onSelectChat],
  )

  const handleOpenActiveChats = useCallback(() => {
    setSelectedJids([])
    setViewingArchived(false)
    setShowSearch(false)
    setChatScreenOpen(false)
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
        setChatScreenOpen(false)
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

  const chatsUnreadCount = countOtherUnreadChats(localUnread, selected?.jid)
  const showConversation = chatScreenOpen && Boolean(selected)

  return (
    <View
      style={[
        styles.screenRoot,
        {
          paddingTop: Math.max(insets.top, 12),
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      {showConversation && selected ? (
        <View style={styles.conversationRoot}>
          <ChatsSingleChatHeader
            chat={selected}
            deviceId={device}
            onBack={() => setChatScreenOpen(false)}
          />
          <View style={styles.conversationBody}>
            <ChatsRightPane
              deviceId={device}
              selectedChat={selected}
              mobileChatOpen={true}
              onOpenActiveChats={handleOpenActiveChats}
            />
          </View>
        </View>
      ) : (
        <View style={styles.listRoot}>
          <ChatLeftPane
            deviceId={device}
            selectedJid={selected?.jid ?? null}
            onSelectChat={handleSelect}
            showSearch={showSearch}
            onToggleSearch={() => setShowSearch((prev) => !prev)}
            onOpenSearch={() => setShowSearch(true)}
            onOpenContact={onOpenContact}
            selectedJids={selectedJids}
            onToggleSelect={handleToggleSelect}
            onClearSelection={clearSelection}
            pinnedMap={pinnedMap}
            archivedJids={archivedJids}
            localUnread={localUnread}
            onClearUnread={onClearUnread}
            viewingArchived={viewingArchived}
            onEnterArchived={() => {
              clearSelection()
              setViewingArchived(true)
            }}
            onExitArchived={() => {
              clearSelection()
              setViewingArchived(false)
            }}
            onArchivedCountChange={setArchivedCount}
            isActing={isActing}
            onPinSelected={(pinned: boolean) => void handlePinSelected(pinned)}
            onArchiveToggleSelected={() => void handleArchiveToggleSelected()}
            onNavigateProfile={handleProfileMenuNavigate}
            chatsUnreadCount={chatsUnreadCount}
            onNavigateTab={onNavigateTab}
          />
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  guardRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
    paddingHorizontal: 14,
    paddingVertical: 24,
  },
  listRoot: {
    flex: 1,
    minHeight: 0,
  },
  conversationRoot: {
    flex: 1,
    minHeight: 0,
  },
  conversationBody: {
    flex: 1,
    minHeight: 0,
  },
})
