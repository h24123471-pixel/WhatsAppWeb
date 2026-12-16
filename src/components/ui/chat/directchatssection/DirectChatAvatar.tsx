import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import type { ChatInfo } from '../../../../api/chat'
import { getUserAvatar } from '../../../../api/user'
import { avatarStyleFor } from '../../../../features/chat/direct-chats.helpers'
import { chatDisplayName } from '../../../../features/chat/display-name'
import { connectionPlaceholder, trackedQueryFn } from '../../../../lib/private-query'
import { useConnection } from '../../../../stores/connection'

export function ChatAvatar({
  chat,
  deviceId,
  size = 42,
  style,
}: {
  chat: ChatInfo
  deviceId: string
  size?: number
  style?: StyleProp<ViewStyle>
}) {
  const title = chatDisplayName(chat)
  const initial = title.slice(0, 1).toUpperCase() || '?'
  const connectionId = useConnection((state) => state.connectionId)
  const palette = avatarStyleFor(chat.jid)

  const avatarQuery = useQuery({
    queryKey: ['chat-avatar', deviceId, chat.jid, connectionId],
    queryFn: trackedQueryFn(connectionId, () => getUserAvatar({ phone: chat.jid }, deviceId)),
    enabled: connectionId !== null && Boolean(chat.jid),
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
          backgroundColor: palette.backgroundColor,
        },
        style,
      ]}
    >
      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.avatarImage} resizeMode="cover" />
      ) : (
        <Text
          maxFontSizeMultiplier={1.15}
          style={[
            styles.avatarInitial,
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
  avatarInitial: {
    fontWeight: '700',
  },
})
