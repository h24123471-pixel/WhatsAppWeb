import { memo } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { User } from 'lucide-react-native'
import { getUserAvatar } from '../../../../api/user'
import { senderAvatarPaletteFor } from '../../.../../features/chat/message-pane-helpers'
import { useNetInfoOnline } from '../../../../hooks/use-net-info-online'
import { connectionPlaceholder, trackedQueryFn } from '../../../../lib/private-query'
import { useConnection } from '../../../../stores/connection'

export const SenderAvatar = memo(function SenderAvatar({
  senderJid,
  label,
  deviceId,
}: {
  senderJid: string
  label: string
  deviceId: string
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const seed = senderJid || label
  const initial = label.trim().slice(0, 1).toUpperCase()

  const avatarQuery = useQuery({
    queryKey: ['group-sender-avatar', deviceId, senderJid, connectionId],
    queryFn: trackedQueryFn(connectionId, () =>
      getUserAvatar({ phone: senderJid }, deviceId),
    ),
    enabled: connectionId !== null && Boolean(senderJid) && networkOnline,
    networkMode: 'offlineFirst',
    retry: false,
    staleTime: 5 * 60_000,
    gcTime: 24 * 60 * 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getUserAvatar>>>(connectionId),
  })

  const palette = senderAvatarPaletteFor(seed)
  const avatarUrl = avatarQuery.data?.url

  return (
    <View style={[styles.senderAvatar, { backgroundColor: palette.bg }]}>
      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.senderAvatarImage} resizeMode="cover" />
      ) : initial ? (
        <Text maxFontSizeMultiplier={1.15} style={[styles.senderAvatarText, { color: palette.color }]}>
          {initial}
        </Text>
      ) : (
        <User size={14} color={palette.color} strokeWidth={2.2} />
      )}
    </View>
  )
})

const styles = StyleSheet.create({
  senderAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginTop: 2,
  },
  senderAvatarImage: {
    width: '100%',
    height: '100%',
  },
  senderAvatarText: {
    fontSize: 12,
    fontWeight: '700',
  },
})
