import { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import type { AppRoute } from '../app'
import {
  archiveChat,
  pinChat,
  type ChatInfo,
} from '../api/chat'
import { WhatsAppBottomNav, type WhatsAppNavTab } from '../components/shared/whatsapp-bottom-nav'
import { ProfileMenu } from '../components/shared/profile-menu'
import { ConnectedChatList } from '../components/chats/chat-list-pane'
import { ConnectedMessageView } from '../components/chats/message-pane'
import { selectedChatForDevice, type ChatSelection } from '../features/chat/device-scope'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'

interface ChatsPageProps {
  initialJid?: string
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
  onNavigate,
  onOpenContact,
  onSelectChat,
  onNavigateTab,
}: ChatsPageProps) {
  const queryClient = useQueryClient()
  const device = useSelectedDevice()
  const [selection, setSelection] = useState<ChatSelection | null>(null)
  const [showSearch, setShowSearch] = useState(false)
  const [selectedJids, setSelectedJids] = useState<string[]>([])
  const [pinnedMap, setPinnedMap] = useState<Record<string, boolean>>({})
  const [archivedJids, setArchivedJids] = useState<Record<string, boolean>>({})
  const [viewingArchived, setViewingArchived] = useState(false)
  const [archivedCount, setArchivedCount] = useState(0)
  const [isActing, setIsActing] = useState(false)
  const [keyboardHeight, setKeyboardHeight] = useState(0)

  const selected = selectedChatForDevice(selection, device)

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow'
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide'

    const onShow = Keyboard.addListener(showEvent, (e) => {
      const h = e.endCoordinates?.height ?? 0
      setKeyboardHeight(h > 0 ? h : 0)
    })
    const onHide = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0)
    })

    return () => {
      onShow.remove()
      onHide.remove()
    }
  }, [])

  useEffect(() => {
    if (!device) {
      setPinnedMap({})
      setArchivedJids({})
      setSelectedJids([])
      setViewingArchived(false)
      setArchivedCount(0)
      return
    }
    setSelectedJids([])
    setViewingArchived(false)
  }, [device])

  useEffect(() => {
    if (viewingArchived && archivedCount === 0) {
      setViewingArchived(false)
    }
  }, [viewingArchived, archivedCount])

  useEffect(() => {
    const jidFromProp = initialJid?.trim()
    if (!device || !jidFromProp) return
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
  }, [device, initialJid])

  const handleSelect = useCallback(
    (chat: ChatInfo) => {
      if (!device) return
      setSelection({ deviceId: device, chat })
      onSelectChat?.(chat)
    },
    [device, onSelectChat],
  )

  const handleToggleSelect = useCallback((jid: string) => {
    setSelectedJids((prev) =>
      prev.includes(jid) ? prev.filter((item) => item !== jid) : [...prev, jid],
    )
  }, [])

  const clearSelection = useCallback(() => {
    setSelectedJids([])
  }, [])

  const refreshChatsQueries = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['chats'] })
  }, [queryClient])

  const handlePinSelected = async (pinned: boolean) => {
    if (selectedJids.length === 0 || isActing) return
    setIsActing(true)
    try {
      await Promise.all(selectedJids.map((jid) => pinChat(jid, pinned)))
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
    if (selectedJids.length === 0 || isActing) return
    const nextArchived = !viewingArchived
    setIsActing(true)
    try {
      await Promise.all(selectedJids.map((jid) => archiveChat(jid, nextArchived)))
      setArchivedJids((prev) => {
        const next = { ...prev }
        for (const jid of selectedJids) {
          next[jid] = nextArchived
        }
        return next
      })
      if (selected && selectedJids.includes(selected.jid)) {
        setSelection(null)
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

  return (
    <KeyboardAvoidingView
      style={styles.screenRoot}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      enabled={Platform.OS === 'ios'}
    >
      <View
        style={[
          styles.splitRow,
          Platform.OS === 'android' && keyboardHeight > 0
            ? { paddingBottom: keyboardHeight + 8 }
            : null,
        ]}
      >
        {/* KUSHOTO: Header fixed juu, orodha ya chats inascroll katikati, BottomNav fixed chini */}
        <View style={styles.leftPane}>
          <View style={styles.listCard}>
            {isSelectionMode ? (
              <View style={styles.headerBar}>
                <View style={styles.headerLeft}>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={clearSelection}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel="Clear selection"
                  >
                    <Text style={styles.iconGlyph}>←</Text>
                  </TouchableOpacity>
                  <Text style={styles.selectionCountText}>{selectedJids.length}</Text>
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
                      <Text style={styles.iconGlyph}>📌</Text>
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
                      <Text style={styles.iconGlyph}>📍</Text>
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
                    <Text style={styles.iconGlyph}>{viewingArchived ? '📤' : '📥'}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={clearSelection}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel="Done"
                  >
                    <Text style={styles.iconGlyph}>⋮</Text>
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
                    <Text style={styles.iconGlyph}>←</Text>
                  </TouchableOpacity>
                  <Text style={styles.brandTitleSingle} numberOfLines={1}>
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
                    <Text style={[styles.iconGlyph, showSearch && styles.iconGlyphActive]}>🔍</Text>
                  </TouchableOpacity>
                  <ProfileMenu deviceId={device} onNavigate={handleProfileMenuNavigate} />
                </View>
              </View>
            ) : (
              <View style={styles.headerBar}>
                <Text style={styles.brandTitle} numberOfLines={2}>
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
                    <Text style={[styles.iconGlyph, showSearch && styles.iconGlyphActive]}>🔍</Text>
                  </TouchableOpacity>
                  <ProfileMenu deviceId={device} onNavigate={handleProfileMenuNavigate} />
                </View>
              </View>
            )}

            <View style={styles.listBody}>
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
                  <Text style={styles.searchFabGlyph}>✦</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.startChatFab}
                  onPress={() => onOpenContact?.()}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  <Text style={styles.startChatGlyph}>💬</Text>
                  <Text style={styles.startChatText} numberOfLines={1}>
                    Start chat
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <View style={styles.leftBottomNavWrap}>
            <WhatsAppBottomNav
              activeTab="chats"
              onSelectTab={(tab) => onNavigateTab?.(tab)}
            />
          </View>
        </View>

        {/* KULIA: Pane ya ujumbe imefungwa ndani ya frame; compose hupanda juu keyboard ikitokea */}
        <View style={styles.rightPane}>
          <View style={styles.conversationCard}>
            {selected ? (
              <ConnectedMessageView
                key={`${device}:${selected.jid}`}
                chat={selected}
                deviceId={device}
              />
            ) : (
              <View style={styles.emptyConversation}>
                <Text style={styles.emptyConversationText}>
                  Select a conversation from the list on the left
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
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
  splitRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 10,
  },
  leftPane: {
    width: '44%',
    minWidth: 165,
    gap: 8,
  },
  listCard: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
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
  iconGlyph: {
    fontSize: 14,
    color: '#e9edef',
  },
  iconGlyphActive: {
    color: '#25d366',
  },
  listBody: {
    flex: 1,
    minHeight: 0,
    padding: 8,
    gap: 8,
    backgroundColor: '#0b141a',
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
  searchFabGlyph: {
    fontSize: 15,
    color: '#25d366',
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
  startChatGlyph: {
    fontSize: 13,
  },
  startChatText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0b141a',
  },
  leftBottomNavWrap: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
  },
  rightPane: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
  conversationCard: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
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
