import { useEffect, useMemo } from 'react'
import { getUserAvatar } from '../api/user'
import type { RegistryDevice } from '../api/types'
import { useSyncedProfile } from './use-profile-sync'
import { usePrivateQuery } from '../lib/private-query'
import { upsertProfileLocal } from '../lib/profile-sync'

/** Fetches a device's own profile picture, scoped to that device. */
export function useDeviceAvatar(device: RegistryDevice | undefined) {
  const deviceId = device?.id ?? ''
  const phone = device?.phone_number || device?.jid || ''
  const syncedProfile = useSyncedProfile(deviceId, device?.jid || phone)

  const cachedData = useMemo(
    () =>
      syncedProfile?.avatarUrl
        ? ({ url: syncedProfile.avatarUrl } as Awaited<ReturnType<typeof getUserAvatar>>)
        : undefined,
    [syncedProfile?.avatarUrl],
  )

  const query = usePrivateQuery({
    queryKey: ['device-avatar', deviceId, phone],
    queryFn: () => getUserAvatar({ phone }, deviceId || undefined),
    enabled: Boolean(phone) && device?.state === 'logged_in',
    networkMode: 'offlineFirst',
    retry: false,
    staleTime: 5 * 60_000,
    gcTime: 24 * 60 * 60_000,
    placeholderData: cachedData,
  })

  useEffect(() => {
    const nextUrl = query.data?.url?.trim()
    const targetJid = device?.jid || phone
    if (!deviceId || !targetJid || !nextUrl) return
    upsertProfileLocal(deviceId, {
      jid: targetJid,
      kind: 'dm',
      ...(device?.display_name?.trim() ? { name: device.display_name.trim() } : {}),
      avatarUrl: nextUrl,
    })
  }, [device?.display_name, device?.jid, deviceId, phone, query.data?.url])

  return useMemo(
    () => ({
      ...query,
      data: query.data?.url ? query.data : cachedData,
    }),
    [cachedData, query],
  )
}
