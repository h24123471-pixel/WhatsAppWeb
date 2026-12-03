import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react'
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
  archiveChat,
  pinChat,
  type ChatInfo,
} from '../api/chat'
import { WhatsAppBottomNav } from '../components/shared/whatsapp-bottom-nav'
import { ProfileMenu } from '../components/shared/profile-menu'
import { ConnectedChatList } from '../components/chats/chat-list-pane'
import { ConnectedMessageView } from '../components/chats/message-pane'
import { selectedChatForDevice, type ChatSelection } from '../features/chat/device-scope'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'

const TABLET_MIN_DP = 600

interface ChatsPageProps {
  initialJid?: string
  onOpenContact?: () => void
  onSelectChat?: (chat: ChatInfo) => void
}

function notifyUser(message: string) {
  Alert.alert('Chats', message)
}

export default function ChatsPage({
  initialJid,
  onOpenContact,
  onSelectChat,
}: ChatsPageProps) {
  const queryClient = useQueryClient()
  const device = useSelectedDevice()
  const { width } = useWindowDimensions()
  const isTablet = width >= TABLET_MIN_DP

  const [selection, setSelection] = useState<ChatSelection | null>(null)
  const [showSearch, setShowSearch] = useState(false)
  const [selectedJids, setSelectedJids] = useState<string[]>([])
  const [pinnedMap, setPinnedMap] = useState<Record<string, boolean>>({})
  const [archivedJids, setArchivedJids] = useState<Record<string, boolean>>({})
  const [viewingArchived, setViewingArchived] = useState(false)
  const [archivedCount, setArchivedCount] = useState(0)
  const [isActing, setIsActing] = useState(false)

  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const selected = selectedChatForDevice(selection, device)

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
      scrollViewRef.current?.scrollTo({ y: 0, animated: true })
    },
    [device, onSelectChat],
  )

  const handleBackToChats = useCallback(() => {
    setSelection(null)
  }, [])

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

  if (!device) {
    return (
      <ScrollView style={styles.screenRoot} contentContainerStyle={styles.guardContent}>
        <DeviceGuard />
      </ScrollView>
    )
  }

  const isSelectionMode = selectedJids.length > 0
  const anySelectedPinned = selectedJids.some((jid) => Boolean(pinnedMap[jid]))

  const showChatListPane = isTablet || !selected
  const showMessagePane = isTablet || Boolean(selected)

  return (
    <View style={styles.screenRoot}>
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContent,
          isTablet && styles.scrollContentTablet,
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {showChatListPane ? (
          <View style={[styles.listCard, isTablet && styles.listCardTablet]}>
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
                  <Text style={styles.brandTitleSingle}>Archived</Text>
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
                  <ProfileMenu deviceId={device} />
                </View>
              </View>
            ) : (
              <View style={styles.headerBar}>
                <Text style={styles.brandTitle}>{'Whatsapp\nMessages'}</Text>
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
                  <ProfileMenu deviceId={device} />
                </View>
              </View>
            )}

            <View style={styles.listBody}>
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
                  <Text style={styles.startChatText}>Start chat</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : null}

        {showMessagePane ? (
          <View style={[styles.conversationCard, isTablet && styles.conversationCardTablet]}>
            {!isTablet && selected ? (
              <View style={styles.headerBar}>
                <View style={styles.headerLeft}>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={handleBackToChats}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel="Back to chats"
                  >
                    <Text style={styles.iconGlyph}>←</Text>
                  </TouchableOpacity>
                  <Text style={styles.brandTitleSingle} numberOfLines={1}>
                    {selected.name || selected.jid.split('@')[0]?.split(':')[0] || selected.jid}
                  </Text>
                </View>
              </View>
            ) : null}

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
        ) : null}
      </ScrollView>

      {!isTablet && !selected ? <WhatsAppBottomNav activeTab="chats" /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 14,
  },
  scrollContentTablet: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  guardContent: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingVertical: 24,
  },
  listCard: {
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
  },
  listCardTablet: {
    width: 360,
    maxWidth: '42%',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandTitle: {
    fontSize: 19,
    fontWeight: '700',
    lineHeight: 23,
    color: '#e9edef',
  },
  brandTitleSingle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#e9edef',
  },
  selectionCountText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#e9edef',
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
    fontSize: 15,
    color: '#e9edef',
  },
  iconGlyphActive: {
    color: '#25d366',
  },
  listBody: {
    padding: 10,
    gap: 12,
    backgroundColor: '#0b141a',
  },
  fabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    paddingTop: 4,
  },
  searchFab: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#2a3942',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchFabGlyph: {
    fontSize: 16,
    color: '#25d366',
  },
  startChatFab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    backgroundColor: '#25d366',
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  startChatGlyph: {
    fontSize: 14,
  },
  startChatText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0b141a',
  },
  conversationCard: {
    minHeight: 360,
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
  },
  conversationCardTablet: {
    flex: 1,
  },
  emptyConversation: {
    flex: 1,
    minHeight: 360,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyConversationText: {
    fontSize: 13.5,
    color: '#8696a0',
    textAlign: 'center',
  },
})
