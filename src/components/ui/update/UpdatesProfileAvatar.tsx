import { Image, StyleSheet, Text, View } from 'react-native'
import { resolveDeviceInitial } from '../../../features/update/updates-initial'
import { useDeviceAvatar } from '../../../hooks/use-device-avatar'
import { useDevices } from '../../../hooks/use-devices'

export interface UpdatesProfileAvatarProps {
  deviceId: string
}

export function UpdatesProfileAvatar({ deviceId }: UpdatesProfileAvatarProps) {
  const { data: devices } = useDevices()
  const device = devices?.find((item) => item.id === deviceId)
  const avatar = useDeviceAvatar(device)
  const initial = resolveDeviceInitial(device?.display_name || device?.jid)

  return (
    <View style={styles.profileAvatar}>
      {avatar.data?.url ? (
        <Image
          source={{ uri: avatar.data.url }}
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
