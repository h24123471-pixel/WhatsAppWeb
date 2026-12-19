import { useEffect, useState } from 'react'
import {
  getCachedProfile,
  loadStoredProfiles,
  normalizeProfileJid,
  subscribeProfileUpdates,
  type SyncedProfile,
} from '../lib/profile-sync'

export function useSyncedProfile(
  deviceId: string,
  jid?: string | null,
): SyncedProfile | undefined {
  const normalizedJid = jid ? normalizeProfileJid(jid) : ''
  const [profile, setProfile] = useState<SyncedProfile | undefined>(() =>
    normalizedJid ? getCachedProfile(deviceId, normalizedJid) : undefined,
  )

  useEffect(() => {
    if (!normalizedJid) {
      setProfile(undefined)
      return
    }

    setProfile(getCachedProfile(deviceId, normalizedJid))
    void loadStoredProfiles(deviceId).then(() => {
      setProfile(getCachedProfile(deviceId, normalizedJid))
    })

    return subscribeProfileUpdates((updatedDeviceId, updatedJid, nextProfile) => {
      const dev = (deviceId || 'default').trim()
      if (updatedDeviceId === dev && updatedJid === normalizedJid) {
        setProfile(nextProfile)
      }
    })
  }, [deviceId, normalizedJid])

  return profile
}
