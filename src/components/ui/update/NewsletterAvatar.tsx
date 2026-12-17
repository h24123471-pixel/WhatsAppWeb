import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { Megaphone } from 'lucide-react-native'
import type { ChatInfo } from '../../../api/chat'
import type { NewsletterMetadata } from '../../../api/newsletter'
import { getUserAvatar } from '../../../api/user'
import { resolveNewsletterTitle } from '../../../features/update/newsletter-helpers'
import { useNetInfoOnline } from '../../../hooks/use-net-info-online'
import { connectionPlaceholder, trackedQueryFn } from '../../../lib/private-query'
import { useConnection } from '../../../stores/connection'

export interface NewsletterAvatarProps {
  chat: ChatInfo
  meta?: NewsletterMetadata
  deviceId: string
  size?: number
  style?: StyleProp<ViewStyle>
}

export function NewsletterAvatar({
  chat,
  meta,
  deviceId,
  size = 40,
  style,
}: NewsletterAvatarProps) {
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  void resolveNewsletterTitle(chat, meta)

  const avatarQuery = useQuery({
    queryKey: ['newsletter-avatar', deviceId, chat.jid, connectionId],
    queryFn: trackedQueryFn(connectionId, () =>
      getUserAvatar({ phone: chat.jid }, deviceId),
    ),
    enabled: connectionId !== null && Boolean(chat.jid) && networkOnline,
    networkMode: 'offlineFirst',
    retry: false,
    staleTime: 5 * 60_000,
    gcTime: 24 * 60 * 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getUserAvatar>>>(connectionId),
  })

  const avatarUrl = avatarQuery.data?.url
  const iconSize = Math.max(14, Math.round(size * 0.44))

  return (
    <View
      style={[
        styles.avatarCircle,
        { width: size, height: size, borderRadius: size / 2 },
        style,
      ]}
    >
      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.avatarImage} resizeMode="cover" />
      ) : (
        <Megaphone size={iconSize} color="#25d366" strokeWidth={2.1} />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  avatarCircle: {
    backgroundColor: '#193827',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
})
