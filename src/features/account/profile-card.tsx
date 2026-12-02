import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native'
import { useSelectedDevice } from '../../hooks/use-device-guard'
import { useDeviceAvatar } from '../../hooks/use-device-avatar'
import { useDevices } from '../../hooks/use-devices'

export function MyProfileCard() {
  const deviceId = useSelectedDevice()
  const { data: devices } = useDevices()
  const device = devices?.find((item) => item.id === deviceId)
  const avatar = useDeviceAvatar(device)

  const avatarUri = avatar.data?.url
  const displayName = device?.display_name || 'No push name set'
  const subtitle = device?.phone_number || device?.jid || 'not paired yet'

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.avatar}>
          {avatarUri ? (
            <Image
              source={{ uri: avatarUri }}
              accessibilityLabel="My avatar"
              style={styles.avatarImage}
              resizeMode="cover"
            />
          ) : avatar.isLoading ? (
            <ActivityIndicator size="small" color="#25d366" />
          ) : (
            <Text style={styles.fallbackIcon}>👤</Text>
          )}
        </View>

        <View style={styles.meta}>
          <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
            {displayName}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1} ellipsizeMode="tail">
            {subtitle}
          </Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#2a3942',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  fallbackIcon: {
    fontSize: 28,
  },
  meta: {
    flex: 1,
    flexDirection: 'column',
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#e9edef',
  },
  subtitle: {
    fontSize: 13,
    color: '#8696a0',
  },
})
