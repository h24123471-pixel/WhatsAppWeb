import { useEffect, useRef, useState } from 'react'
import { CircleUserRound } from 'lucide-react'
import type { ChatInfo } from '@/api/chat'
import type { NewsletterMetadata } from '@/api/newsletter'
import { BroadcastStatusSection } from '@/components/updates/broadcast-status-section'
import {
  ChannelDetailPane,
  NewsletterChannelSection,
} from '@/components/updates/newsletter-channel-section'
import { WhatsAppBottomNav } from '@/components/shared/whatsapp-bottom-nav'
import { selectedChatForDevice, type ChatSelection } from '@/features/chat/device-scope'
import { DeviceGuard, useSelectedDevice } from '@/hooks/use-device-guard'
import { useDeviceAvatar } from '@/hooks/use-device-avatar'
import { useDevices } from '@/hooks/use-devices'
import '@/styles/whatsapp-ui.css'

function ProfileAvatar({ deviceId }: { deviceId: string }) {
  const { data: devices } = useDevices()
  const device = devices?.find((item) => item.id === deviceId)
  const avatar = useDeviceAvatar(device)

  return (
    <div className="wa-profile-pic overflow-hidden">
      {avatar.data?.url ? (
        <img
          src={avatar.data.url}
          alt={device?.display_name || 'Profile'}
          className="h-full w-full object-cover"
        />
      ) : (
        <CircleUserRound className="size-5 text-white" />
      )}
    </div>
  )
}

export default function UpdatesPage() {
  const device = useSelectedDevice()
  const [selection, setSelection] = useState<ChatSelection | null>(null)
  const [selectedMeta, setSelectedMeta] = useState<NewsletterMetadata | undefined>(undefined)
  const rootRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const messagePane = useRef<HTMLElement>(null)

  const selectedChannel = selectedChatForDevice(selection, device)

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

  if (!device) return <DeviceGuard />

  const handleSelectChannel = (chat: ChatInfo, meta?: NewsletterMetadata) => {
    setSelection({ deviceId: device, chat })
    setSelectedMeta(meta)
    messagePane.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  return (
    <div ref={rootRef} className="wa-root">
      <div ref={viewportRef} className="wa-scale-viewport">
        <div className="wa-app-container">
          <aside className="wa-left-panel">
            <div className="wa-sidebar-header">
              <span className="wa-brand-title">
                Whatsapp
                <br />
                Updates
              </span>
              <div className="wa-header-actions">
                <ProfileAvatar deviceId={device} />
              </div>
            </div>

            <div className="wa-messages-card">
              <div className="wa-chat-list flex flex-col gap-3">
                <BroadcastStatusSection deviceId={device} />
                <NewsletterChannelSection
                  deviceId={device}
                  selectedJid={selectedChannel?.jid ?? null}
                  onSelectChannel={handleSelectChannel}
                />
              </div>
            </div>

            <WhatsAppBottomNav activeTab="updates" />
          </aside>

          <main ref={messagePane} className="wa-chat-pane">
            {selectedChannel ? (
              <ChannelDetailPane
                key={`${device}:${selectedChannel.jid}`}
                chat={selectedChannel}
                meta={selectedMeta}
                deviceId={device}
              />
            ) : (
              <div className="wa-empty-state">Select a channel from the left or view a status</div>
            )}
          </main>
        </div>
      </div>
    </div>
  )
}
