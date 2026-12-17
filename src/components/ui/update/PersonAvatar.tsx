import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { getUserAvatar } from '../../../api/user'
import { avatarColorsFor, isStatusBroadcast } from '../../../features/update/status-helpers'
import { connectionPlaceholder, trackedQueryFn } from '../../../lib/private-query'
import { useConnection } from '../../../stores/connection'

export interface PersonAvatarProps {
  jid: string
  name: string
  deviceId: string
  size?: number
  style?: StyleProp<ViewStyle>
}

export function PersonAvatar({
  jid,
  name,
  deviceId,
  size = 40,
  style,
}: PersonAvatarProps) {
  const connectionId = useConnection((state) => state.connectionId)
  const initial = name.slice(0, 1).toUpperCase() || 'S'
  const canLookup = connectionId !== null && Boolean(jid) && !isStatusBroadcast(jid)
  const palette = avatarColorsFor(jid || name)

  const avatarQuery = useQuery({
    queryKey: ['person-avatar', deviceId, jid, connectionId],
    queryFn: trackedQueryFn(connectionId, () => getUserAvatar({ phone: jid }, deviceId)),
    enabled: canLookup,
    retry: false,
    staleTime: 5 * 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getUserAvatar>>>(connectionId),
  })

  const avatarUrl = avatarQuery.data?.url

  return (
    <View
      style={[
        styles.avatarCircle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: palette.bg,
        },
        style,
      ]}
    >
      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.avatarImage} resizeMode="cover" />
      ) : (
        <Text
          style={[
            styles.avatarText,
            { color: palette.color, fontSize: Math.max(12, size * 0.4) },
          ]}
        >
          {initial}
        </Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  avatarCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    fontWeight: '700',
  },
})
