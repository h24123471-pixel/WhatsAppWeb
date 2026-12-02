import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  MessageSquare,
  MoreVertical,
  Pin,
  PinOff,
  Search,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  archiveChat,
  pinChat,
  type ChatInfo,
} from '@/api/chat'
import { WhatsAppBottomNav } from '@/components/shared/whatsapp-bottom-nav'
import { ProfileMenu } from '@/components/shared/profile-menu'
import { ConnectedChatList } from '@/components/chats/chat-list-pane'
import { ConnectedMessageView } from '@/components/chats/message-pane'
import { selectedChatForDevice, type ChatSelection } from '@/features/chat/device-scope'
import { DeviceGuard, useSelectedDevice } from '@/hooks/use-device-guard'
import { cn } from '@/lib/utils'
import '@/styles/whatsapp-ui.css'

function loadBoolMap(storageKey: string): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {}
  } catch {
    return {}
  }
}

function saveBoolMap(storageKey: string, map: Record<string, boolean>) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(map))
  } catch {
    // ignore storage quota errors
  }
}

export default function ChatsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const device = useSelectedDevice()
  const [selection, setSelection] = useState<ChatSelection | null>(null)
  const [showSearch, setShowSearch] = useState(false)
  const [selectedJids, setSelectedJids] = useState<string[]>([])
  const [pinnedMap, setPinnedMap] = useState<Record<string, boolean>>({})
  const [archivedJids, setArchivedJids] = useState<Record<string, boolean>>({})
  const [viewingArchived, setViewingArchived] = useState(false)
  const [archivedCount, setArchivedCount] = useState(0)
  const [isActing, setIsActing] = useState(false)

  const rootRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const messagePane = useRef<HTMLElement>(null)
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
    setPinnedMap(loadBoolMap(`wa_pinned_chats:${device}`))
    setArchivedJids(loadBoolMap(`wa_archived_chats:${device}`))
    setSelectedJids([])
    setViewingArchived(false)
  }, [device])

  useEffect(() => {
    if (!device) return
    saveBoolMap(`wa_pinned_chats:${device}`, pinnedMap)
  }, [device, pinnedMap])

  useEffect(() => {
    if (!device) return
    saveBoolMap(`wa_archived_chats:${device}`, archivedJids)
  }, [device, archivedJids])

  useEffect(() => {
    if (viewingArchived && archivedCount === 0) {
      setViewingArchived(false)
    }
  }, [viewingArchived, archivedCount])

  useEffect(() => {
    const jidFromQuery = searchParams.get('jid')?.trim()
    if (!device || !jidFromQuery) return
    setSelection((prev) => {
      if (prev?.deviceId === device && prev.chat.jid === jidFromQuery) return prev
      return {
        deviceId: device,
        chat: {
          jid: jidFromQuery,
          name: jidFromQuery.split('@')[0]?.split(':')[0] || jidFromQuery,
          last_message_time: '',
        } as ChatInfo,
      }
    })
  }, [device, searchParams])

  useEffect(() => {
    const initialFullHeight =
      window.visualViewport?.height || window.innerHeight || document.documentElement.clientHeight

    const syncViewport = () => {
      const rootEl = rootRef.current
      if (!rootEl) return
      const vvHeight =
        window.visualViewport?.height || window.innerHeight || document.documentElement.clientHeight
      if (viewportRef.current) {
        viewportRef.current.style.top = '0px'
      }
      rootEl.style.setProperty('--full-h', `${initialFullHeight}px`)
      rootEl.style.setProperty('--chat-h', `${vvHeight}px`)
      rootEl.style.setProperty('--ui-scale', '1')
      rootEl.style.setProperty('--inv-scale', '1')
    }
    syncViewport()
    window.visualViewport?.addEventListener('resize', syncViewport)
    window.addEventListener('resize', syncViewport)
    return () => {
      window.visualViewport?.removeEventListener('resize', syncViewport)
      window.removeEventListener('resize', syncViewport)
    }
  }, [])

  const handleSelect = useCallback(
    (chat: ChatInfo) => {
      if (!device) return
      setSelection({ deviceId: device, chat })
      messagePane.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    },
    [device],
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
      toast.success(pinned ? 'Chat pinned' : 'Chat unpinned')
      refreshChatsQueries()
      clearSelection()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update pin status')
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
      toast.success(nextArchived ? 'Chat archived' : 'Chat unarchived')
      refreshChatsQueries()
      clearSelection()
    } catch (err) {
      toast.error(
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
    return <DeviceGuard />
  }

  const isSelectionMode = selectedJids.length > 0
  const anySelectedPinned = selectedJids.some((jid) => Boolean(pinnedMap[jid]))

  return (
    <div ref={rootRef} className="wa-root">
      <div ref={viewportRef} className="wa-scale-viewport">
        <div className="wa-app-container">
          <aside className="wa-left-panel">
            {isSelectionMode ? (
              <div className="wa-sidebar-header">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={clearSelection}
                    aria-label="Clear selection"
                    className="wa-icon-btn"
                  >
                    <ArrowLeft className="size-4" />
                  </button>
                  <span className="text-base font-semibold text-white">
                    {selectedJids.length}
                  </span>
                </div>

                <div className="wa-header-actions">
                  {anySelectedPinned ? (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => void handlePinSelected(false)}
                      title="Unpin"
                      className="wa-icon-btn"
                    >
                      <PinOff className="size-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => void handlePinSelected(true)}
                      title="Pin"
                      className="wa-icon-btn"
                    >
                      <Pin className="size-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => void handleArchiveToggleSelected()}
                    title={viewingArchived ? 'Unarchive' : 'Archive'}
                    aria-label={viewingArchived ? 'Unarchive' : 'Archive'}
                    className="wa-icon-btn"
                  >
                    {viewingArchived ? (
                      <ArchiveRestore className="size-4" />
                    ) : (
                      <Archive className="size-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={clearSelection}
                    title="Done"
                    className="wa-icon-btn"
                  >
                    <MoreVertical className="size-4" />
                  </button>
                </div>
              </div>
            ) : viewingArchived ? (
              <div className="wa-sidebar-header">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      clearSelection()
                      setViewingArchived(false)
                    }}
                    aria-label="Back to chats"
                    className="wa-icon-btn"
                  >
                    <ArrowLeft className="size-4" />
                  </button>
                  <span className="wa-brand-title">Archived</span>
                </div>

                <div className="wa-header-actions">
                  <button
                    type="button"
                    className={cn('wa-icon-btn', showSearch && 'is-active')}
                    onClick={() => setShowSearch((prev) => !prev)}
                    title="Search"
                  >
                    <Search className="size-4" />
                  </button>
                  <ProfileMenu deviceId={device} />
                </div>
              </div>
            ) : (
              <div className="wa-sidebar-header">
                <span className="wa-brand-title">
                  Whatsapp
                  <br />
                  Messages
                </span>
                <div className="wa-header-actions">
                  <button
                    type="button"
                    className={cn('wa-icon-btn', showSearch && 'is-active')}
                    onClick={() => setShowSearch((prev) => !prev)}
                    title="Search"
                  >
                    <Search className="size-4" />
                  </button>
                  <ProfileMenu deviceId={device} />
                </div>
              </div>
            )}

            <div className="wa-messages-card">
              <div className="wa-tab-panel active">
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
              </div>

              <div className="wa-fab-group">
                <button
                  type="button"
                  className="wa-gemini-fab"
                  title="Search"
                  onClick={() => setShowSearch(true)}
                >
                  <Sparkles className="size-4" />
                </button>
                <button
                  type="button"
                  className="wa-start-chat-fab"
                  onClick={() => navigate('/contact')}
                >
                  <MessageSquare className="size-4" />
                  <span>Start chat</span>
                </button>
              </div>
            </div>

            <WhatsAppBottomNav activeTab="chats" />
          </aside>

          <main ref={messagePane} className="wa-chat-pane">
            {selected ? (
              <ConnectedMessageView
                key={`${device}:${selected.jid}`}
                chat={selected}
                deviceId={device}
              />
            ) : (
              <div className="wa-empty-state">
                Select a conversation from the list on the left
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  )
}
