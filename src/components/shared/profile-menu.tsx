import { useNavigate } from 'react-router-dom'
import { CircleUserRound, MoreVertical } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useDeviceAvatar } from '@/hooks/use-device-avatar'
import { useDevices } from '@/hooks/use-devices'
import { cn } from '@/lib/utils'

// Badilisha namba hii (kwa px): punguza mfano 124 au ongeza mfano 170
const MENU_WIDTH = 110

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

export function ProfileMenu({
  deviceId,
  onAccount,
  onScheduled,
  onNewGroup,
  onSettings,
  className,
}: {
  deviceId: string
  onAccount?: () => void
  onScheduled?: () => void
  onNewGroup?: () => void
  onSettings?: () => void
  className?: string
}) {
  const navigate = useNavigate()

  const go = (customHandler: (() => void) | undefined, fallbackPath: string) => {
    if (customHandler) {
      customHandler()
    } else {
      navigate(fallbackPath)
    }
  }

  return (
    <div className={cn('relative flex items-center gap-1', className)}>
      <ProfileAvatar deviceId={deviceId} />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="wa-icon-btn data-[state=open]:is-active"
            title="More options"
            aria-label="More options"
          >
            <MoreVertical className="size-4" />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          sideOffset={6}
          style={{
            width: `${MENU_WIDTH}px`,
            minWidth: `${MENU_WIDTH}px`,
            maxWidth: `${MENU_WIDTH}px`,
          }}
          className="rounded-lg border border-white/10 bg-[#23272f] p-0 py-1 text-[15px] font-medium text-white shadow-xl ring-0"
        >
          <DropdownMenuItem
            onSelect={() => go(onAccount, '/account')}
            className="flex w-full cursor-pointer items-center rounded-none px-3 py-2 text-left text-white transition-colors hover:bg-white/10 focus:bg-white/10 focus:text-white"
          >
            <span>Account</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onSelect={() => go(onScheduled, '/scheduled')}
            className="flex w-full cursor-pointer items-center rounded-none px-3 py-2 text-left text-white transition-colors hover:bg-white/10 focus:bg-white/10 focus:text-white"
          >
            <span>Scheduled</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onSelect={() => go(onNewGroup, '/contact?mode=new-group')}
            className="flex w-full cursor-pointer items-center rounded-none px-3 py-2 text-left text-white transition-colors hover:bg-white/10 focus:bg-white/10 focus:text-white"
          >
            <span>New group</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onSelect={() => go(onSettings, '/settings')}
            className="flex w-full cursor-pointer items-center rounded-none px-3 py-2 text-left text-white transition-colors hover:bg-white/10 focus:bg-white/10 focus:text-white"
          >
            <span>Settings</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
