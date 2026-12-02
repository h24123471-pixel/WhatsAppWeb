import { useMemo, useState, type ComponentType, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CircleUserRound,
  Image,
  LogOut,
  RefreshCw,
  ScanSearch,
  Settings,
  Smartphone,
  Store,
  UserRoundCheck,
  UserRoundSearch,
} from 'lucide-react'
import { ActionCard } from '@/components/shared/action-card'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AvatarForm } from '@/features/account/avatar-form'
import { BusinessProfileForm } from '@/features/account/business-profile-form'
import { ChangeAvatarForm } from '@/features/account/change-avatar-form'
import { PrivacyView } from '@/features/account/privacy-view'
import { MyProfileCard } from '@/features/account/profile-card'
import { PushnameForm } from '@/features/account/pushname-form'
import { UserCheckForm } from '@/features/account/user-check-form'
import { UserInfoForm } from '@/features/account/user-info-form'
import { RecipientBar } from '@/features/messaging/recipient-bar'
import { useDeviceAvatar } from '@/hooks/use-device-avatar'
import { DeviceGuard, useSelectedDevice } from '@/hooks/use-device-guard'
import { useDevices } from '@/hooks/use-devices'
import { cn } from '@/lib/utils'
import { useConnection } from '@/stores/connection'

interface LookupType {
  value: string
  label: string
  description: string
  icon: ComponentType<{ className?: string }>
  form: ReactNode
}

const lookups: LookupType[] = [
  {
    value: 'info',
    label: 'User info',
    description: "Look up a user's public info by phone or LID.",
    icon: UserRoundSearch,
    form: <UserInfoForm />,
  },
  {
    value: 'check',
    label: 'User check',
    description: 'Check whether a number is on WhatsApp.',
    icon: UserRoundCheck,
    form: <UserCheckForm />,
  },
  {
    value: 'avatar',
    label: 'Avatar',
    description: 'Fetch a profile picture by phone or group.',
    icon: Image,
    form: <AvatarForm />,
  },
  {
    value: 'business',
    label: 'Business profile',
    description: "Fetch a WhatsApp Business account's public profile.",
    icon: Store,
    form: <BusinessProfileForm />,
  },
]

function AccountCenterAvatar({
  device,
}: {
  device?: { id: string; display_name?: string; jid?: string }
}) {
  const avatar = useDeviceAvatar(device as never)

  return (
    <div className="mx-auto flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-[#1e242b] shadow-lg ring-2 ring-[#25d366]/70">
      {avatar.data?.url ? (
        <img
          src={avatar.data.url}
          alt={device?.display_name || 'Account'}
          className="h-full w-full object-cover"
        />
      ) : (
        <CircleUserRound className="size-12 text-[#9aa0a6]" />
      )}
    </div>
  )
}

function LookupPanel() {
  const [type, setType] = useState('info')
  const active = lookups.find((item) => item.value === type) ?? lookups[0]

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-[#15191e] p-2">
        {lookups.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            onClick={() => setType(value)}
            aria-pressed={type === value}
            className={cn(
              'flex flex-1 min-w-[120px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-colors sm:text-sm',
              type === value
                ? 'bg-[#25d366] text-[#0b141a]'
                : 'text-[#9aa0a6] hover:bg-white/5 hover:text-white',
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      <div className="sm:hidden">
        <Label className="mb-1.5 block text-xs text-[#9aa0a6]">Lookup type</Label>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="border-white/10 bg-[#15191e] text-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="border-white/10 bg-[#15191e] text-white">
            {lookups.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card className="border-white/10 bg-[#15191e] text-white">
        <div key={active.value} className="animate-in fade-in flex flex-col gap-4 duration-200">
          <CardHeader>
            <CardTitle className="text-base text-white">{active.label}</CardTitle>
            <CardDescription className="text-[#9aa0a6]">{active.description}</CardDescription>
          </CardHeader>
          <CardContent>{active.form}</CardContent>
        </div>
      </Card>
    </div>
  )
}

export default function AccountPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const selectedDeviceId = useSelectedDevice()
  const { data: devices, isFetching: devicesFetching } = useDevices()

  const connectionId = useConnection((state) => state.connectionId)
  const disconnect = useConnection((state) => state.disconnect)

  const [synced, setSynced] = useState(false)

  const activeDevice = useMemo(
    () => devices?.find((item) => item.id === selectedDeviceId) ?? devices?.[0],
    [devices, selectedDeviceId],
  )

  const handleSyncAccount = () => {
    void queryClient.invalidateQueries({ queryKey: ['devices'] })
    setSynced(true)
    window.setTimeout(() => setSynced(false), 1800)
  }

  const handleLogout = () => {
    queryClient.clear()
    disconnect()
    navigate('/')
  }

  if (!selectedDeviceId) {
    return (
      <div className="min-h-screen w-full bg-[#0b0d10] px-3 py-6 text-white">
        <div className="mx-auto max-w-2xl">
          <DeviceGuard />
        </div>
      </div>
    )
  }

  const displayName = activeDevice?.display_name || selectedDeviceId || 'Connected Account'
  const subtitle = activeDevice?.jid || activeDevice?.id || 'No active session'
  const isOnline = Boolean(connectionId || activeDevice)

  return (
    <div className="min-h-screen w-full bg-[#0b0d10] text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-3 py-4 sm:px-5 sm:py-6">
        {/* Top Bar */}
        <header className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#9aa0a6] transition-colors hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="size-5" />
          </button>

          <button
            type="button"
            onClick={handleSyncAccount}
            aria-label="Refresh account"
            className="flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[#9aa0a6] transition-colors hover:bg-white/10 hover:text-white"
          >
            {synced ? (
              <>
                <Check className="size-4 text-[#25d366]" />
                <span className="text-[#25d366]">Synced</span>
              </>
            ) : (
              <>
                <RefreshCw className={cn('size-4', devicesFetching && 'animate-spin')} />
                <span>Sync</span>
              </>
            )}
          </button>
        </header>

        {/* Centered Profile Identity */}
        <section className="mb-6 flex flex-col items-center text-center">
          <AccountCenterAvatar device={activeDevice} />
          <h1 className="mt-3.5 text-xl font-semibold tracking-tight text-white">
            {displayName}
          </h1>
          <p className="mt-1 max-w-md truncate font-mono text-xs text-[#9aa0a6]">{subtitle}</p>

          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#15191e] px-3 py-1 text-xs">
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                isOnline ? 'bg-[#25d366]' : 'bg-amber-400',
              )}
            />
            <span className={isOnline ? 'text-[#25d366]' : 'text-amber-300'}>
              {isOnline ? 'Active Session' : 'Standby'}
            </span>
          </div>
        </section>

        {/* Main Tabs: My Account & Lookup */}
        <Tabs defaultValue="account" className="flex flex-1 flex-col gap-4">
          <TabsList className="grid w-full grid-cols-2 rounded-2xl border border-white/10 bg-[#15191e] p-1">
            <TabsTrigger
              value="account"
              className="gap-2 rounded-xl data-[state=active]:bg-[#25d366] data-[state=active]:text-[#0b141a]"
            >
              <CircleUserRound className="size-4" />
              <span>My account</span>
            </TabsTrigger>
            <TabsTrigger
              value="lookup"
              className="gap-2 rounded-xl data-[state=active]:bg-[#25d366] data-[state=active]:text-[#0b141a]"
            >
              <ScanSearch className="size-4" />
              <span>Lookup</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="account" className="mt-0 flex flex-col gap-3.5">
            <MyProfileCard />

            <ActionCard title="Change avatar" description="Update your own profile picture.">
              <ChangeAvatarForm />
            </ActionCard>

            <ActionCard title="Change push name" description="Update your WhatsApp display name.">
              <PushnameForm />
            </ActionCard>

            <ActionCard title="My privacy" description="Your current privacy settings.">
              <PrivacyView />
            </ActionCard>

            <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#15191e]">
              <div className="divide-y divide-white/10">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/5"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <Smartphone className="size-4 shrink-0 text-[#25d366]" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white">Linked devices</div>
                      <div className="truncate text-xs text-[#9aa0a6]">
                        {devices?.length
                          ? `${devices.length} device${devices.length > 1 ? 's' : ''} registered`
                          : 'Switch or manage connected devices'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-[#9aa0a6]" />
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/settings')}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/5"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <Settings className="size-4 shrink-0 text-[#9aa0a6]" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white">App & server settings</div>
                      <div className="truncate text-xs text-[#9aa0a6]">
                        Server URL, appearance, cache & metrics
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-[#9aa0a6]" />
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left text-red-400 transition-colors hover:bg-red-500/10"
                >
                  <LogOut className="size-4 shrink-0" />
                  <span className="text-sm font-medium">Disconnect & logout</span>
                </button>
              </div>
            </section>
          </TabsContent>

          <TabsContent value="lookup" className="mt-0 flex flex-col gap-3.5">
            <RecipientBar showStatus={false} />
            <LookupPanel />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
