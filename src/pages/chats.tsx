import { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  MessageSquarePlus,
  MoreVertical,
  Pin,
  PinOff,
  Search,
  Sparkles,
} from 'lucide-react-native'
import type { AppRoute } from '../app'
import {
  archiveChat,
  pinChat,
  type ChatInfo,
} from '../api/chat'
import { WhatsAppBottomNav, type WhatsAppNavTab } from '../components/shared/whatsapp-bottom-nav'
import { ProfileMenu } from '../components/shared/profile-menu'
import { SplitScreenShell, SPLIT_SCREEN_MIN_DP } from '../components/shared/split-screen-shell'
import { ConnectedChatList } from '../components/chats/chat-list-pane'
import { ConnectedMessageView } from '../components/chats/message-pane'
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
  const { width } = useWindowDimensions()
  const safeWidth = width > 0 ? width : 360
  const isDualScreen = safeWidth >= SPLIT_SCREEN_MIN_DP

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
    if (isDualScreen) {
      setMobileChatOpen(false)
    } else if (!selected) {
      setMobileChatOpen(false)
    }
  }, [isDualScreen, selected])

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
      if (!isDualScreen) {
        setMobileChatOpen(true)
      }
      onSelectChat?.(chat)
    },
    [device, isDualScreen, onClearUnread, onSelectChat],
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

  const isSelectionMode = selectedJids.length > 0
  const anySelectedPinned = selectedJids.some((jid) => Boolean(pinnedMap[jid]))
  const chatsUnreadCount = Object.entries(localUnread).filter(
    ([jid, count]) => (count ?? 0) > 0 && jid !== selected?.jid,
  ).length

  if (!isDualScreen && mobileChatOpen && selected) {
    return (
      <View style={styles.singleScreenRoot}>
        <View style={styles.singleCard}>
          <View style={styles.mobileChatHeader}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => setMobileChatOpen(false)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Back to chats"
            >
              <ArrowLeft size={18} color="#e9edef" strokeWidth={2} />
            </TouchableOpacity>
            <Text maxFontSizeMultiplier={1.15} style={styles.mobileChatTitle} numberOfLines={1}>
              {chatDisplayName(selected)}
            </Text>
          </View>
          <View style={styles.mobileChatBody}>
            <ConnectedMessageView
              key={`${device}:${selected.jid}`}
              chat={selected}
              deviceId={device}
              onOpenActiveChats={handleOpenActiveChats}
            />
          </View>
        </View>
      </View>
    )
  }

  const leftHeader = isSelectionMode ? (
    <View style={styles.headerBar}>
      <View style={styles.headerLeft}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={clearSelection}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Clear selection"
        >
          <ArrowLeft size={16} color="#e9edef" strokeWidth={2} />
        </TouchableOpacity>
        <Text maxFontSizeMultiplier={1.15} style={styles.selectionCountText}>
          {selectedJids.length}
        </Text>
      </View>

      <View style={styles.headerActions}>
        {anySelectedPinned ? (
          <TouchableOpacity
            style={styles.iconBtn}
            disabled={isActing}
            onPress={() => void handlePinSelected(false)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Unpin"
          >
            <PinOff size={15} color="#e9edef" strokeWidth={2} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.iconBtn}
            disabled={isActing}
            onPress={() => void handlePinSelected(true)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Pin"
          >
            <Pin size={15} color="#e9edef" strokeWidth={2} />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.iconBtn}
          disabled={isActing}
          onPress={() => void handleArchiveToggleSelected()}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={viewingArchived ? 'Unarchive' : 'Archive'}
        >
          {viewingArchived ? (
            <ArchiveRestore size={15} color="#e9edef" strokeWidth={2} />
          ) : (
            <Archive size={15} color="#e9edef" strokeWidth={2} />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.iconBtn}
          onPress={clearSelection}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Done"
        >
          <MoreVertical size={15} color="#e9edef" strokeWidth={2} />
        </TouchableOpacity>
      </View>
    </View>
  ) : viewingArchived ? (
    <View style={styles.headerBar}>
      <View style={styles.headerLeft}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => {
            clearSelection()
            setViewingArchived(false)
          }}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Back to chats"
        >
          <ArrowLeft size={16} color="#e9edef" strokeWidth={2} />
        </TouchableOpacity>
        <Text maxFontSizeMultiplier={1.15} style={styles.brandTitleSingle} numberOfLines={1}>
          Archived
        </Text>
      </View>

      <View style={styles.headerActions}>
        <TouchableOpacity
          style={[styles.iconBtn, showSearch && styles.iconBtnActive]}
          onPress={() => setShowSearch((prev) => !prev)}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Search"
        >
          <Search
            size={15}
            color={showSearch ? '#25d366' : '#e9edef'}
            strokeWidth={2}
          />
        </TouchableOpacity>
        <ProfileMenu deviceId={device} onNavigate={handleProfileMenuNavigate} />
      </View>
    </View>
  ) : (
    <View style={styles.headerBar}>
      <Text maxFontSizeMultiplier={1.15} style={styles.brandTitle} numberOfLines={2}>
        {'Whatsapp\nMessages'}
      </Text>
      <View style={styles.headerActions}>
        <TouchableOpacity
          style={[styles.iconBtn, showSearch && styles.iconBtnActive]}
          onPress={() => setShowSearch((prev) => !prev)}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Search"
        >
          <Search
            size={15}
            color={showSearch ? '#25d366' : '#e9edef'}
            strokeWidth={2}
          />
        </TouchableOpacity>
        <ProfileMenu deviceId={device} onNavigate={handleProfileMenuNavigate} />
      </View>
    </View>
  )

  const leftBody = (
    <>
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
    </>
  )

  const rightContent = selected ? (
    <ConnectedMessageView
      key={`${device}:${selected.jid}`}
      chat={selected}
      deviceId={device}
      onOpenActiveChats={handleOpenActiveChats}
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
      forceDualScreen={isDualScreen}
      leftHeader={leftHeader}
      leftBody={leftBody}
      leftBottomNav={
        <WhatsAppBottomNav
          activeTab="chats"
          chatsUnreadCount={chatsUnreadCount}
          onSelectTab={(tab) => onNavigateTab?.(tab)}
        />
      }
      rightContent={rightContent}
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
  singleScreenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 10,
  },
  singleCard: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
  },
  mobileChatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  backBtn: {
    padding: 4,
  },
  mobileChatTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '700',
    color: '#e9edef',
  },
  mobileChatBody: {
    flex: 1,
    minHeight: 0,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 6,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 20,
    color: '#e9edef',
    flexShrink: 1,
  },
  brandTitleSingle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#e9edef',
    flexShrink: 1,
  },
  selectionCountText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#e9edef',
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnActive: {
    backgroundColor: 'rgba(37, 211, 102, 0.16)',
    borderWidth: 1,
    borderColor: '#25d366',
  },
  chatListScroll: {
    flex: 1,
    minHeight: 0,
  },
  chatListScrollContent: {
    paddingBottom: 6,
  },
  fabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    paddingTop: 2,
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
