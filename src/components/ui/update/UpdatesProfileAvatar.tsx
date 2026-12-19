import { useEffect } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { resolveDeviceInitial } from '../../../features/update/updates-initial'
import { useDeviceAvatar } from '../../../hooks/use-device-avatar'
import { useDevices } from '../../../hooks/use-devices'
import { useSyncedProfile } from '../../../hooks/use-profile-sync'
import { upsertProfileLocal } from '../../../lib/profile-sync'

export interface UpdatesProfileAvatarProps {
  deviceId: string
}

export function UpdatesProfileAvatar({ deviceId }: UpdatesProfileAvatarProps) {
  const { data: devices } = useDevices()
  const device = devices?.find((item) => item.id === deviceId)
  const avatar = useDeviceAvatar(device)
  const syncedProfile = useSyncedProfile(deviceId, device?.jid)

  useEffect(() => {
    if (!deviceId || !device?.jid) return
    const nextUrl = avatar.data?.url?.trim()
    const nextName = device.display_name?.trim()
    if (nextUrl || nextName) {
      upsertProfileLocal(deviceId, {
        jid: device.jid,
        kind: 'dm',
        ...(nextName ? { name: nextName } : {}),
        ...(nextUrl ? { avatarUrl: nextUrl } : {}),
      })
    }
  }, [avatar.data?.url, device?.display_name, device?.jid, deviceId])

  const imageUri = avatar.data?.url?.trim() || syncedProfile?.avatarUrl
  const label =
    syncedProfile?.name || device?.display_name || device?.jid || undefined
  const initial = resolveDeviceInitial(label)

  return (
    <View style={styles.profileAvatar}>
      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          style={styles.profileAvatarImage}
          resizeMode="cover"
        />
      ) : (
        <Text maxFontSizeMultiplier={1.15} style={styles.profileAvatarText}>
          {initial}
        </Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  profileAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#202c33',
    borderWidth: 1.5,
    borderColor: '#25d366',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  profileAvatarImage: {
    width: '100%',
    height: '100%',
  },
  profileAvatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#25d366',
  },
})
