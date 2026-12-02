import { useEffect, useRef, useState } from 'react'
import { CircleUserRound, PhoneOff } from 'lucide-react'
import { WhatsAppBottomNav } from '@/components/shared/whatsapp-bottom-nav'
import { CallRejectForm } from '@/features/call/call-reject-form'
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

export default function CallsPage() {
  const device = useSelectedDevice()
  const [showMobilePane, setShowMobilePane] = useState(true)
  const rootRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)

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

  if (!device) {
    return <DeviceGuard />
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
                Calls
              </span>
              <div className="wa-header-actions">
                <ProfileAvatar deviceId={device} />
              </div>
            </div>

            <div className="wa-messages-card p-4">
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2.5 rounded-2xl bg-[#242528] p-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#193827] text-[#25d366]">
                    <PhoneOff className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#f1f3f4]">
                      Call Controls
                    </p>
                    <p className="truncate text-xs text-[#9aa0a6]">
                      Reject incoming calls by JID & Call ID
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowMobilePane(true)}
                  className="rounded-xl border border-white/10 bg-[#242528] px-3.5 py-2.5 text-left text-xs font-medium text-[#e3e3e3] transition-colors hover:bg-[#2c2d31]"
                >
                  Open Reject Call Form
                </button>
              </div>
            </div>

            <WhatsAppBottomNav activeTab="calls" />
          </aside>

          <main
            className="wa-chat-pane"
            style={showMobilePane ? { display: 'flex' } : undefined}
          >
            <div className="wa-conv-header">
              <div className="wa-conv-user">
                <span className="wa-conv-name">Reject Incoming Call</span>
              </div>
            </div>

            <div className="wa-right-card overflow-y-auto p-4 sm:p-5">
              <CallRejectForm />
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
