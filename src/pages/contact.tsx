import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, CircleUserRound, MessageSquare, Search, X } from 'lucide-react'
import { listContacts, getUserAvatar } from '@/api/user'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { DeviceGuard, useSelectedDevice } from '@/hooks/use-device-guard'
import { toApiError } from '@/lib/api-error'
import { connectionPlaceholder, trackedQueryFn, usePrivateQuery } from '@/lib/private-query'
import { useConnection } from '@/stores/connection'

const AVATAR_PALETTE = [
  { bg: '#81c784', color: '#0a3312' },
  { bg: '#ce93d8', color: '#2d0b36' },
  { bg: '#ffb74d', color: '#3d2200' },
  { bg: '#ff8a65', color: '#3b1005' },
  { bg: '#ffd54f', color: '#3b2c00' },
  { bg: '#e57373', color: '#3b0a0a' },
  { bg: '#4fc3f7', color: '#062c3d' },
  { bg: '#a1887f', color: '#2b1b17' },
]

function avatarStyleFor(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  const item = AVATAR_PALETTE[hash % AVATAR_PALETTE.length]
  return { backgroundColor: item.bg, color: item.color }
}

function ContactAvatarRow({
  jid,
  name,
  deviceId,
}: {
  jid: string
  name: string
  deviceId: string
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const avatarQuery = useQuery({
    queryKey: ['contact-page-avatar', deviceId, jid, connectionId],
    queryFn: trackedQueryFn(connectionId, () => getUserAvatar({ phone: jid }, deviceId)),
    enabled: connectionId !== null && Boolean(jid),
    retry: false,
    staleTime: 5 * 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getUserAvatar>>>(connectionId),
  })

  const palette = avatarStyleFor(jid)
  const hasAvatarUrl = Boolean(avatarQuery.data?.url)

  return (
    <Avatar className="size-10 shrink-0">
      {hasAvatarUrl && (
        <AvatarImage src={avatarQuery.data?.url} alt={name} className="object-cover" />
      )}
      <AvatarFallback
        style={{ backgroundColor: palette.backgroundColor, color: palette.color }}
        className="flex items-center justify-center"
      >
        <CircleUserRound className="size-6 stroke-[2]" style={{ color: palette.color }} />
      </AvatarFallback>
    </Avatar>
  )
}

function normalizeSortKey(contact: { name?: string; jid: string }): string {
  const rawName = (contact.name || '').trim()
  if (rawName) return rawName
  return contact.jid.split('@')[0]?.split(':')[0] || contact.jid
}

function formatContactNumber(jid: string): string {
  const userPart = jid.split('@')[0]?.split(':')[0] || ''
  if (!userPart) return jid
  return userPart.startsWith('+') ? userPart : `+${userPart}`
}

export default function ContactPage() {
  const device = useSelectedDevice()
  const navigate = useNavigate()
  const [searchOpen, setSearchOpen] = useState(false)
  const [search, setSearch] = useState('')

  const { data, isLoading, error } = usePrivateQuery({
    queryKey: ['contacts', device],
    queryFn: listContacts,
    enabled: !!device,
  })

  const contacts = data?.data ?? []

  const sortedAndFiltered = useMemo(() => {
    const sorted = [...contacts].sort((a, b) => {
      const keyA = normalizeSortKey(a)
      const keyB = normalizeSortKey(b)
      const cmp = keyA.localeCompare(keyB, undefined, { sensitivity: 'base' })
      if (cmp !== 0) return cmp
      return a.jid.localeCompare(b.jid)
    })

    const q = search.trim().toLowerCase()
    if (!q) return sorted

    return sorted.filter((contact) => {
      const name = (contact.name || '').toLowerCase()
      const numberLabel = formatContactNumber(contact.jid).toLowerCase()
      return (
        name.includes(q) ||
        numberLabel.includes(q) ||
        contact.jid.toLowerCase().includes(q)
      )
    })
  }, [contacts, search])

  const handleOpenChat = (jid: string) => {
    navigate(`/chats?jid=${encodeURIComponent(jid)}`)
  }

  if (!device) {
    return <DeviceGuard />
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 p-3 sm:p-5">
      <div className="flex items-center justify-between gap-2 border-b pb-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="hover:bg-accent flex size-9 items-center justify-center rounded-full transition-colors"
          >
            <ArrowLeft className="size-4" />
          </button>
          <div>
            <h1 className="text-base font-semibold leading-tight">Select contact</h1>
            <p className="text-muted-foreground text-xs">
              {search.trim()
                ? `${sortedAndFiltered.length} of ${contacts.length} contacts`
                : `${contacts.length} contacts`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setSearchOpen((prev) => {
              if (prev) setSearch('')
              return !prev
            })
          }}
          aria-label="Toggle search"
          className="hover:bg-accent flex size-9 items-center justify-center rounded-full transition-colors"
        >
          {searchOpen ? <X className="size-4" /> : <Search className="size-4" />}
        </button>
      </div>

      {searchOpen && (
        <div className="relative flex items-center">
          <Search className="text-muted-foreground pointer-events-none absolute left-3 size-3.5" />
          <Input
            type="text"
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or number..."
            className="h-9 pr-8 pl-8 text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="text-muted-foreground hover:text-foreground absolute right-2.5 p-0.5"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      )}

      <p className="text-muted-foreground px-1 text-xs font-medium">Contacts on WhatsApp</p>

      {isLoading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : error ? (
        <p className="text-destructive text-sm">{toApiError(error).message}</p>
      ) : sortedAndFiltered.length === 0 ? (
        <p className="text-muted-foreground py-8 text-center text-sm">
          {contacts.length === 0 ? 'No contacts synced.' : 'No matching contacts found.'}
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {sortedAndFiltered.map((contact) => {
            const title = contact.name?.trim() || formatContactNumber(contact.jid)
            const subtitle = formatContactNumber(contact.jid)

            return (
              <li key={contact.jid}>
                <button
                  type="button"
                  onClick={() => handleOpenChat(contact.jid)}
                  className="hover:bg-accent/60 flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <ContactAvatarRow jid={contact.jid} name={title} deviceId={device} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{title}</p>
                      <p className="text-muted-foreground truncate font-mono text-xs">{subtitle}</p>
                    </div>
                  </div>
                  <MessageSquare className="text-muted-foreground size-4 shrink-0" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
