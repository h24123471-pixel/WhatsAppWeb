import { useEffect, useRef } from 'react'
import { CircleUserRound } from 'lucide-react'
import { WhatsAppBottomNav } from '@/components/shared/whatsapp-bottom-nav'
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

export default function CommunitiesPage() {
  const device = useSelectedDevice()
  const rootRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const syncViewport = () => {
      const rootEl = rootRef.current
      if (!rootEl) return
      const vvWidth = window.visualViewport?.width || window.innerWidth
      const vvHeight = window.visualViewport?.height || window.innerHeight
      void vvWidth
      if (viewportRef.current) {
        viewportRef.current.style.top = `${window.visualViewport?.offsetTop ?? 0}px`
      }
      rootEl.style.setProperty('--full-h', `${vvHeight}px`)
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

  return (
    <div ref={rootRef} className="wa-root">
      <div ref={viewportRef} className="wa-scale-viewport">
        <div className="wa-app-container">
          <aside className="wa-left-panel">
            <div className="wa-sidebar-header">
              <span className="wa-brand-title">
                Whatsapp
                <br />
                Communities
              </span>
              <div className="wa-header-actions">
                <ProfileAvatar deviceId={device} />
              </div>
            </div>

            <div className="wa-messages-card" />

            <WhatsAppBottomNav activeTab="communities" />
          </aside>
        </div>
      </div>
    </div>
  )
}
