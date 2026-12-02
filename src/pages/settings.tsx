import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTheme } from 'next-themes'
import {
  Activity,
  ArrowLeft,
  Check,
  CircleUserRound,
  HardDrive,
  LogOut,
  MessageSquare,
  Palette,
  RefreshCw,
  Server,
  Smartphone,
  UserCog,
} from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { MetricsCard } from '@/features/server/metrics-card'
import { useAppInfo } from '@/hooks/use-app-info'
import { useDeviceAvatar } from '@/hooks/use-device-avatar'
import { useSelectedDevice } from '@/hooks/use-device-guard'
import { useDevices } from '@/hooks/use-devices'
import { formatBytes } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useConnection } from '@/stores/connection'

const MEDIA_AUTO_PREVIEW_KEY = 'wa_settings_media_preview'
const COMPACT_TIME_KEY = 'wa_settings_compact_time'

// ============================================================================
// UKUBWA WA MAANDISHI (FONT SIZE SCALE) — Badilisha namba hizi unavyotaka
// Mfano: 'text-[22px]' -> 'text-[24px]' au 'text-[16px]' -> 'text-[18px]'
// ============================================================================
const PROFILE_NAME_TEXT = 'text-[27px]' // Ukubwa wa jina kuu (mf. J_Wizzy_Tz)
const PROFILE_SUBTITLE_TEXT = 'text-[18px]' // Ukubwa wa JID / namba chini ya jina
const ITEM_TITLE_TEXT = 'text-[21px]' // Ukubwa wa majina ya menu (Account, Linked devices, n.k.)
const ITEM_DESC_TEXT = 'text-[18px]' // Ukubwa wa maelezo mafupi chini ya kila menu
const DETAIL_LABEL_TEXT = 'text-[18px]' // Ukubwa wa label ndani ya sub-pages (Connection, Appearance, n.k.)
const DETAIL_VALUE_TEXT = 'text-[18px]' // Ukubwa wa value/mono ndani ya sub-pages

type SettingsSection = 'overview' | 'connection' | 'metrics' | 'appearance' | 'chats' | 'storage'

function SettingsCenterAvatar({
  device,
}: {
  device?: { id: string; display_name?: string; jid?: string }
}) {
  const avatar = useDeviceAvatar(device as never)

  return (
    <div className="mx-auto flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-[#1e242b]">
      {avatar.data?.url ? (
        <img
          src={avatar.data.url}
          alt={device?.display_name || 'Profile'}
          className="h-full w-full object-cover"
        />
      ) : (
        <CircleUserRound className="size-12 text-[#9aa0a6]" />
      )}
    </div>
  )
}

export default function SettingsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const selectedDeviceId = useSelectedDevice()
  const { data: devices } = useDevices()
  const { data: info, isLoading: infoLoading, error: infoError } = useAppInfo()
  const { theme, setTheme } = useTheme()

  const baseUrl = useConnection((state) => state.baseUrl)
  const username = useConnection((state) => state.username)
  const connect = useConnection((state) => state.connect)
  const disconnect = useConnection((state) => state.disconnect)

  const activeDevice = useMemo(
    () => devices?.find((item) => item.id === selectedDeviceId) ?? devices?.[0],
    [devices, selectedDeviceId],
  )

  const [section, setSection] = useState<SettingsSection>('overview')
  const [serverDraft, setServerDraft] = useState(baseUrl ?? '')
  const [serverSaved, setServerSaved] = useState(false)
  const [cacheCleared, setCacheCleared] = useState(false)
  const [mediaPreview, setMediaPreview] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(MEDIA_AUTO_PREVIEW_KEY)
      return saved === null ? true : saved === 'true'
    } catch {
      return true
    }
  })
  const [compactTime, setCompactTime] = useState<boolean>(() => {
    try {
      return localStorage.getItem(COMPACT_TIME_KEY) === 'true'
    } catch {
      return false
    }
  })

  useEffect(() => {
    setServerDraft(baseUrl ?? '')
  }, [baseUrl])

  const handleBack = () => {
    if (section !== 'overview') {
      setSection('overview')
      return
    }
    navigate(-1)
  }

  const handleSaveServer = () => {
    const trimmed = serverDraft.trim()
    if (!trimmed) {
      disconnect()
      return
    }
    void connect(trimmed)
    setServerSaved(true)
    window.setTimeout(() => setServerSaved(false), 2000)
  }

  const handleClearCache = () => {
    queryClient.clear()
    setCacheCleared(true)
    window.setTimeout(() => setCacheCleared(false), 2000)
  }

  const handleToggleMediaPreview = (value: boolean) => {
    setMediaPreview(value)
    try {
      localStorage.setItem(MEDIA_AUTO_PREVIEW_KEY, String(value))
    } catch {
      // ignore storage error
    }
  }

  const handleToggleCompactTime = (value: boolean) => {
    setCompactTime(value)
    try {
      localStorage.setItem(COMPACT_TIME_KEY, String(value))
    } catch {
      // ignore storage error
    }
  }

  const handleLogout = () => {
    queryClient.clear()
    disconnect()
    navigate('/')
  }

  const sectionTitle: Record<SettingsSection, string> = {
    overview: '',
    connection: 'Connection & server',
    metrics: 'Server health',
    appearance: 'Appearance',
    chats: 'Chats & media',
    storage: 'Storage & cache',
  }

  const displayName = activeDevice?.display_name || selectedDeviceId || 'Connected Account'
  const deviceSubtitle = activeDevice?.jid || activeDevice?.id || selectedDeviceId || ''

  return (
    <div className="min-h-screen w-full bg-[#0e0e10] text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col py-3 sm:py-5">
        {/* Top Bar */}
        <header className="mb-2 flex items-center gap-3 px-3 sm:px-5">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Back"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#e4e6eb] transition-colors hover:bg-white/10"
          >
            <ArrowLeft className="size-5" />
          </button>
          {section !== 'overview' && (
            <h1 className={cn('font-medium text-white', ITEM_TITLE_TEXT)}>
              {sectionTitle[section]}
            </h1>
          )}
        </header>

        {/* OVERVIEW: Centered Profile + Plain List */}
        {section === 'overview' && (
          <div className="flex flex-col">
            <div className="mb-5 flex flex-col items-center px-4 pt-1 text-center">
              <SettingsCenterAvatar device={activeDevice} />
              {/* Jina la profile — hariri PROFILE_NAME_TEXT juu */}
              <h1 className={cn('mt-3 font-medium tracking-tight text-white', PROFILE_NAME_TEXT)}>
                {displayName}
              </h1>
              {/* JID / Namba — hariri PROFILE_SUBTITLE_TEXT juu */}
              {deviceSubtitle && (
                <p
                  className={cn(
                    'mt-0.5 max-w-sm truncate font-mono text-[#9aa0a6]',
                    PROFILE_SUBTITLE_TEXT,
                  )}
                >
                  {deviceSubtitle}
                </p>
              )}
            </div>

            <div className="flex flex-col">
              <button
                type="button"
                onClick={() => navigate('/account')}
                className="flex w-full items-center gap-5 px-5 py-3.5 text-left transition-colors hover:bg-white/5"
              >
                <UserCog className="size-5 shrink-0 text-[#9aa0a6]" />
                <div className="min-w-0">
                  {/* Hariri ITEM_TITLE_TEXT na ITEM_DESC_TEXT juu */}
                  <div className={cn('font-normal text-white', ITEM_TITLE_TEXT)}>Account</div>
                  <div className={cn('truncate text-[#9aa0a6]', ITEM_DESC_TEXT)}>
                    Profile photo, display name, privacy & lookup
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/')}
                className="flex w-full items-center gap-5 px-5 py-3.5 text-left transition-colors hover:bg-white/5"
              >
                <Smartphone className="size-5 shrink-0 text-[#9aa0a6]" />
                <div className="min-w-0">
                  <div className={cn('font-normal text-white', ITEM_TITLE_TEXT)}>
                    Linked devices
                  </div>
                  <div className={cn('truncate text-[#9aa0a6]', ITEM_DESC_TEXT)}>
                    {devices?.length
                      ? `${devices.length} device${devices.length > 1 ? 's' : ''} connected`
                      : 'Switch or manage connected devices'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSection('connection')}
                className="flex w-full items-center gap-5 px-5 py-3.5 text-left transition-colors hover:bg-white/5"
              >
                <Server className="size-5 shrink-0 text-[#9aa0a6]" />
                <div className="min-w-0">
                  <div className={cn('font-normal text-white', ITEM_TITLE_TEXT)}>
                    Connection & server
                  </div>
                  <div className={cn('truncate text-[#9aa0a6]', ITEM_DESC_TEXT)}>
                    {baseUrl || 'Server URL, auth username & /app/info'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSection('metrics')}
                className="flex w-full items-center gap-5 px-5 py-3.5 text-left transition-colors hover:bg-white/5"
              >
                <Activity className="size-5 shrink-0 text-[#9aa0a6]" />
                <div className="min-w-0">
                  <div className={cn('font-normal text-white', ITEM_TITLE_TEXT)}>
                    Server health
                  </div>
                  <div className={cn('truncate text-[#9aa0a6]', ITEM_DESC_TEXT)}>
                    Runtime metrics & system status
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSection('appearance')}
                className="flex w-full items-center gap-5 px-5 py-3.5 text-left transition-colors hover:bg-white/5"
              >
                <Palette className="size-5 shrink-0 text-[#9aa0a6]" />
                <div className="min-w-0">
                  <div className={cn('font-normal text-white', ITEM_TITLE_TEXT)}>Appearance</div>
                  <div className={cn('truncate text-[#9aa0a6]', ITEM_DESC_TEXT)}>
                    App theme ({theme || 'system'})
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSection('chats')}
                className="flex w-full items-center gap-5 px-5 py-3.5 text-left transition-colors hover:bg-white/5"
              >
                <MessageSquare className="size-5 shrink-0 text-[#9aa0a6]" />
                <div className="min-w-0">
                  <div className={cn('font-normal text-white', ITEM_TITLE_TEXT)}>
                    Chats & media
                  </div>
                  <div className={cn('truncate text-[#9aa0a6]', ITEM_DESC_TEXT)}>
                    Media preview & compact timestamps
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSection('storage')}
                className="flex w-full items-center gap-5 px-5 py-3.5 text-left transition-colors hover:bg-white/5"
              >
                <HardDrive className="size-5 shrink-0 text-[#9aa0a6]" />
                <div className="min-w-0">
                  <div className={cn('font-normal text-white', ITEM_TITLE_TEXT)}>
                    Storage & cache
                  </div>
                  <div className={cn('truncate text-[#9aa0a6]', ITEM_DESC_TEXT)}>
                    Clear cached data & refresh queries
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-5 px-5 py-3.5 text-left text-red-400 transition-colors hover:bg-white/5"
              >
                <LogOut className="size-5 shrink-0" />
                <div className="min-w-0">
                  <div className={cn('font-normal', ITEM_TITLE_TEXT)}>Disconnect & logout</div>
                  <div className={cn('truncate text-red-400/75', ITEM_DESC_TEXT)}>
                    End current dashboard session
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* SUB-VIEW 1: CONNECTION & SERVER */}
        {section === 'connection' && (
          <div className="flex flex-col gap-4 px-5 py-2">
            <div>
              <label
                className={cn('block text-[#9aa0a6]', DETAIL_LABEL_TEXT)}
                htmlFor="settings-server-url"
              >
                Backend Base URL
              </label>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input
                  id="settings-server-url"
                  type="url"
                  value={serverDraft}
                  onChange={(e) => setServerDraft(e.target.value)}
                  placeholder="https://your-backend-url.up.railway.app"
                  className={cn(
                    'h-10 flex-1 rounded-lg border border-white/15 bg-transparent px-3 font-mono text-white placeholder-[#9aa0a6]/60 focus:border-[#25d366] focus:outline-none',
                    DETAIL_VALUE_TEXT,
                  )}
                />
                <button
                  type="button"
                  onClick={handleSaveServer}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#25d366] px-4 text-sm font-medium text-[#0b141a]"
                >
                  {serverSaved ? (
                    <>
                      <Check className="size-4" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <span>Save</span>
                  )}
                </button>
              </div>
            </div>

            <div className={cn('space-y-3 border-t border-white/10 pt-4', DETAIL_LABEL_TEXT)}>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#9aa0a6]">Username</span>
                <span className={cn('truncate font-mono text-white', DETAIL_VALUE_TEXT)}>
                  {username || '— (no basic auth)'}
                </span>
              </div>

              {infoLoading && <Skeleton className="h-14 w-full bg-white/10" />}

              {infoError && (
                <p className={cn('text-[#9aa0a6]', ITEM_DESC_TEXT)}>
                  This server does not expose /app/info yet (needs the cross-origin enablers
                  update).
                </p>
              )}

              {info && (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[#9aa0a6]">Version</span>
                    <span className={cn('font-mono text-white', DETAIL_VALUE_TEXT)}>
                      {info.version}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[#9aa0a6]">Device OS name</span>
                    <span className={cn('font-mono text-white', DETAIL_VALUE_TEXT)}>
                      {info.os}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[#9aa0a6]">Max image / file / video</span>
                    <span className={cn('text-right font-mono text-white', DETAIL_VALUE_TEXT)}>
                      {formatBytes(info.max_image_size)} / {formatBytes(info.max_file_size)} /{' '}
                      {formatBytes(info.max_video_size)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* SUB-VIEW 2: SERVER HEALTH METRICS */}
        {section === 'metrics' && (
          <div className="px-5 py-2">
            <MetricsCard />
          </div>
        )}

        {/* SUB-VIEW 3: APPEARANCE */}
        {section === 'appearance' && (
          <div className="flex items-center justify-between gap-4 px-5 py-3">
            <div>
              <div className={cn('text-white', ITEM_TITLE_TEXT)}>Theme</div>
              <div className={cn('text-[#9aa0a6]', ITEM_DESC_TEXT)}>
                Choose interface color theme
              </div>
            </div>

            <Select value={theme} onValueChange={setTheme}>
              <SelectTrigger className="w-36 border-white/15 bg-transparent text-white">
                <SelectValue placeholder="Theme" />
              </SelectTrigger>
              <SelectContent className="border-white/15 bg-[#16181d] text-white">
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="dark">Dark</SelectItem>
                <SelectItem value="system">System</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {/* SUB-VIEW 4: CHATS & MEDIA */}
        {section === 'chats' && (
          <div className="flex flex-col">
            <div className="flex items-center justify-between gap-4 px-5 py-3.5">
              <div>
                <div className={cn('text-white', ITEM_TITLE_TEXT)}>Media preview</div>
                <div className={cn('text-[#9aa0a6]', ITEM_DESC_TEXT)}>
                  Automatically load media thumbnails in chats & status
                </div>
              </div>
              <Switch checked={mediaPreview} onCheckedChange={handleToggleMediaPreview} />
            </div>

            <div className="flex items-center justify-between gap-4 px-5 py-3.5">
              <div>
                <div className={cn('text-white', ITEM_TITLE_TEXT)}>Compact timestamps</div>
                <div className={cn('text-[#9aa0a6]', ITEM_DESC_TEXT)}>
                  Show concise time labels in chat & update lists
                </div>
              </div>
              <Switch checked={compactTime} onCheckedChange={handleToggleCompactTime} />
            </div>
          </div>
        )}

        {/* SUB-VIEW 5: STORAGE & CACHE */}
        {section === 'storage' && (
          <div className="flex items-center justify-between gap-4 px-5 py-3.5">
            <div>
              <div className={cn('text-white', ITEM_TITLE_TEXT)}>Query cache</div>
              <div className={cn('text-[#9aa0a6]', ITEM_DESC_TEXT)}>
                Clear cached queries and refresh live data
              </div>
            </div>

            <button
              type="button"
              onClick={handleClearCache}
              className={cn(
                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/15 px-3 font-medium text-white transition-colors hover:bg-white/10',
                DETAIL_LABEL_TEXT,
              )}
            >
              {cacheCleared ? (
                <>
                  <Check className="size-3.5 text-[#25d366]" />
                  <span>Cleared</span>
                </>
              ) : (
                <>
                  <RefreshCw className="size-3.5" />
                  <span>Clear cache</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
