import { useEffect } from 'react'
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import type { ChatInfo } from '../../../../api/chat'
import { getUserAvatar } from '../../../../api/user'
import { avatarStyleFor } from '../../../../features/chat/direct-chats.helpers'
import { chatDisplayName } from '../../../../features/chat/display-name'
import { useSyncedProfile } from '../../../../hooks/use-profile-sync'
import { connectionPlaceholder, trackedQueryFn } from '../../../../lib/private-query'
import { inferProfileKind, upsertProfileLocal } from '../../../../lib/profile-sync'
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
  const syncedProfile = useSyncedProfile(deviceId, chat.jid)
  const resolvedTitle = chatDisplayName(chat)
  const title =
    resolvedTitle && resolvedTitle !== chat.jid
      ? resolvedTitle
      : syncedProfile?.name || resolvedTitle
  const initial = title.slice(0, 1).toUpperCase() || '?'
  const connectionId = useConnection((state) => state.connectionId)
  const palette = avatarStyleFor(chat.jid)

  const avatarQuery = useQuery({
    queryKey: ['chat-avatar', deviceId, chat.jid, connectionId],
    queryFn: trackedQueryFn(connectionId, () => getUserAvatar({ phone: chat.jid }, deviceId)),
    enabled: connectionId !== null && Boolean(chat.jid),
    networkMode: 'offlineFirst',
    retry: false,
    staleTime: 5 * 60_000,
    gcTime: 24 * 60 * 60_000,
    notifyOnChangeProps: ['data', 'error'],
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getUserAvatar>>>(connectionId),
  })

  useEffect(() => {
    if (!deviceId || !chat.jid) return
    const nextUrl = avatarQuery.data?.url?.trim()
    const nextName = title && title !== chat.jid ? title : undefined
    if (nextUrl || nextName) {
      upsertProfileLocal(deviceId, {
        jid: chat.jid,
        kind: inferProfileKind(chat.jid),
        ...(nextName ? { name: nextName } : {}),
        ...(nextUrl ? { avatarUrl: nextUrl } : {}),
      })
    }
  }, [avatarQuery.data?.url, chat.jid, deviceId, title])

  const avatarUrl = avatarQuery.data?.url?.trim() || syncedProfile?.avatarUrl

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
