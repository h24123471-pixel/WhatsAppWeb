import { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  MessageSquarePlus,
  Sparkles,
} from 'lucide-react-native'
import type { AppRoute } from '../app'
import {
  archiveChat,
  pinChat,
  type ChatInfo,
} from '../api/chat'
import { WhatsAppBottomNav, type WhatsAppNavTab } from '../components/shared/whatsapp-bottom-nav'
import { ChatsHeaderBar } from '../components/shared/chats-header-bar'
import { SplitScreenShell } from '../components/shared/split-screen-shell'
import { ChatAvatar, ConnectedChatList } from '../components/chats/chat-list-pane'
import { ConnectedMessageView } from '../components/chats/message-pane'
import { ChatControls } from '../features/chat/chat-controls'
import { chatDisplayName } from '../features/chat/display-name'
import { selectedChatForDevice, type ChatSelection } from '../features/chat/device-scope'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'
import { useNetInfoOnline } from '../hooks/use-net-info-online'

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

  const patchCachedChats = useCallback(
    (targetDeviceId: string, jids: string[], patch: Record<string, unknown>) => {
      const queries = queryClient.getQueriesData<unknown>({
        predicate: (q) => {
          const root = String(q.queryKey[0] ?? '')
          return (root === 'chats' || root === 'chat-list') && q.queryKey.includes(targetDeviceId)
        },
      })

      for (const [queryKey, data] of queries) {
        const applyPatch = (arr: unknown[]) =>
          arr.map((entry) => {
            if (!entry || typeof entry !== 'object') return entry
            const item = entry as Record<string, unknown>
            const jid = String(item.jid ?? item.chat_jid ?? item.id ?? '')
            if (!jids.includes(jid)) return entry
            return { ...item, ...patch }
          })

        if (Array.isArray(data)) {
          queryClient.setQueryData(queryKey, applyPatch(data))
        } else if (data && typeof data === 'object') {
          const record = data as Record<string, unknown>
          if (Array.isArray(record.chats)) {
            queryClient.setQueryData(queryKey, { ...record, chats: applyPatch(record.chats) })
          } else if (Array.isArray(record.items)) {
            queryClient.setQueryData(queryKey, { ...record, items: applyPatch(record.items) })
          }
        }
      }
    },
    [queryClient],
  )

  const refreshChatsQueries = useCallback(() => {
    if (!networkOnline) return
    void queryClient.invalidateQueries({
      predicate: (q) => {
        const root = String(q.queryKey[0] ?? '')
        return root === 'chats' || root === 'chat-list'
      },
    })
  }, [networkOnline, queryClient])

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
      patchCachedChats(device, selectedJids, { pinned, is_pinned: pinned })
      notifyUser(pinned ? 'Chat pinned' : 'Chat unpinned')
      refreshChatsQueries()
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
      patchCachedChats(device, selectedJids, {
        archived: nextArchived,
        is_archived: nextArchived,
      })
      if (selected && selectedJids.includes(selected.jid)) {
        setSelection(null)
        setMobileChatOpen(false)
      }
      notifyUser(nextArchived ? 'Chat archived' : 'Chat unarchived')
      refreshChatsQueries()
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
  const chatsUnreadCount = Object.entries(localUnread).filter(
    ([jid, count]) => (count ?? 0) > 0 && jid !== selected?.jid,
  ).length

  const singleChatHeader = selected ? (
    <View style={styles.singleChatBar}>
      <TouchableOpacity
        style={styles.backIconBtn}
        onPress={() => setMobileChatOpen(false)}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel="Back to chats"
      >
        <ArrowLeft size={18} color="#e9edef" strokeWidth={2} />
      </TouchableOpacity>

      <ChatAvatar chat={selected} deviceId={device} size={34} />

      <Text maxFontSizeMultiplier={1.15} style={styles.singleChatTitle} numberOfLines={1}>
        {chatDisplayName(selected)}
      </Text>

      <ChatControls chat={selected} />
    </View>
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
    <View style={styles.leftBodyWrap}>
      <ScrollView
        style={styles.chatListScroll}
        contentContainerStyle={styles.chatListScrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
      >
        <ConnectedChatList
          key={`chats:${device}`}
          deviceId={device}
          selectedJid={selected?.jid ?? null}
          onSelect={handleSelect}
          showSearch={showSearch}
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
      </ScrollView>

      <View style={styles.fabRow}>
        <TouchableOpacity
          style={styles.searchFab}
          onPress={() => setShowSearch(true)}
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

  const rightContent = selected ? (
    <ConnectedMessageView
      key={`${device}:${selected.jid}`}
      chat={selected}
      deviceId={device}
      onOpenActiveChats={handleOpenActiveChats}
      hideHeaderBar={mobileChatOpen}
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
  singleChatBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#111b21',
  },
  backIconBtn: {
    padding: 4,
  },
  singleChatTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '600',
    color: '#e9edef',
  },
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
