import { useEffect } from 'react'
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { Check } from 'lucide-react-native'
import type { ChatInfo } from '../../../../api/chat'
import { getUserAvatar } from '../../../../api/user'
import { avatarStyleFor } from '../../../../features/chat/chat-list.helpers'
import { chatDisplayName } from '../../../../features/chat/display-name'
import { useNetInfoOnline } from '../../../../hooks/use-net-info-online'
import { useSyncedProfile } from '../../../../hooks/use-profile-sync'
import { trackedQueryFn } from '../../../../lib/private-query'
import { inferProfileKind, upsertProfileLocal } from '../../../../lib/profile-sync'
import { useConnection } from '../../../../stores/connection'

export function ChatAvatar({
  chat,
  deviceId,
  size = 40,
  style,
  selected,
}: {
  chat: ChatInfo
  deviceId: string
  size?: number
  style?: StyleProp<ViewStyle>
  selected?: boolean
}) {
  const syncedProfile = useSyncedProfile(deviceId, chat.jid)
  const resolvedTitle = chatDisplayName(chat)
  const title =
    resolvedTitle && resolvedTitle !== chat.jid
      ? resolvedTitle
      : syncedProfile?.name || resolvedTitle
  const initial = title.slice(0, 1).toUpperCase() || '?'
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const palette = avatarStyleFor(chat.jid)

  const avatarQuery = useQuery({
    queryKey: ['chat-avatar', deviceId, chat.jid, connectionId],
    queryFn: trackedQueryFn(connectionId, () =>
      getUserAvatar({ phone: chat.jid }, deviceId),
    ),
    enabled: connectionId !== null && Boolean(chat.jid) && networkOnline,
    networkMode: 'offlineFirst',
    retry: false,
    staleTime: 5 * 60_000,
    gcTime: 24 * 60 * 60_000,
    notifyOnChangeProps: ['data', 'error'],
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
    <View style={[styles.avatarWrap, { width: size, height: size }, style]}>
      <View
        style={[
          styles.avatarCircle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: palette.bg,
          },
        ]}
      >
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatarImage} resizeMode="cover" />
        ) : (
          <Text
            style={[
              styles.avatarInitial,
              { color: palette.color, fontSize: Math.max(12, size * 0.4) },
            ]}
          >
            {initial}
          </Text>
        )}
      </View>
      {selected ? (
        <View style={styles.selectedBadge}>
          <Check size={10} color="#0b141a" strokeWidth={2.8} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  avatarWrap: {
    position: 'relative',
  },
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
  selectedBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#25d366',
    borderWidth: 1.5,
    borderColor: '#0b141a',
    alignItems: 'center',
    justifyContent: 'center',
  },
})
