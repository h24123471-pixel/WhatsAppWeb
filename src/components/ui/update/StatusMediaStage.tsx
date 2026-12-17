import {
  ActivityIndicator,
  Image,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQuery } from '@tanstack/react-query'
import type { MessageInfo } from '../../../api/chat'
import { downloadMedia } from '../../../api/message'
import { messageMediaQueryKey } from '../../../features/chat/device-scope'
import { STATUS_BROADCAST_JID } from '../../../features/update/status-helpers'
import { useAppInfo } from '../../../hooks/use-app-info'
import { toApiError } from '../../../lib/api-error'
import { trackedQueryFn } from '../../../lib/private-query'
import { rerootServerUrl } from '../../../lib/url'
import { useConnection } from '../../../stores/connection'

export interface StatusMediaStageProps {
  message: MessageInfo
  deviceId: string
  onMediaProgress?: (percent: number) => void
  onMediaEnded?: () => void
}

export function StatusMediaStage({
  message,
  deviceId,
  onMediaProgress,
  onMediaEnded,
}: StatusMediaStageProps) {
  const baseUrl = useConnection((state) => state.baseUrl)
  const connectionId = useConnection((state) => state.connectionId)
  const { data: info } = useAppInfo()
  const chatJid = message.chat_jid || STATUS_BROADCAST_JID

  const query = useQuery({
    queryKey: messageMediaQueryKey(deviceId, message.id, chatJid, connectionId),
    queryFn: trackedQueryFn(connectionId, () => downloadMedia(message.id, chatJid, deviceId)),
    enabled: connectionId !== null && Boolean(message.id),
    staleTime: Infinity,
    retry: false,
  })

  if (query.isLoading) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color="#25d366" />
        <Text style={styles.mutedCaption}>Loading {message.media_type || 'media'}...</Text>
      </View>
    )
  }

  if (query.isError || !query.data) {
    return (
      <View style={styles.centerBox}>
        <Text style={styles.errorText}>
          {query.error ? toApiError(query.error).message : 'Failed to load media'}
        </Text>
      </View>
    )
  }

  const src = rerootServerUrl(baseUrl ?? '', query.data.file_path, info?.base_path ?? '')
  const type = (message.media_type || '').toLowerCase()

  if (type.includes('image')) {
    return (
      <Image
        key={message.id || src}
        source={{ uri: src }}
        onLoad={() => onMediaProgress?.(100)}
        style={styles.mediaImage}
        resizeMode="contain"
      />
    )
  }

  return (
    <View style={styles.mediaFallbackBox}>
      <Text style={styles.mediaTypeBadge}>{message.media_type || 'Attachment'}</Text>
      <Text style={styles.mediaFileName} numberOfLines={2}>
        {query.data.filename || message.content || 'Media status item'}
      </Text>
      <View style={styles.mediaActionsRow}>
        {src ? (
          <TouchableOpacity
            style={styles.openExternalBtn}
            onPress={() => void Linking.openURL(src)}
            activeOpacity={0.8}
          >
            <Text style={styles.openExternalBtnText}>Open externally</Text>
          </TouchableOpacity>
        ) : null}
        {onMediaEnded ? (
          <TouchableOpacity
            style={styles.nextItemBtn}
            onPress={() => {
              onMediaProgress?.(100)
              onMediaEnded()
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.nextItemBtnText}>Next</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
  },
  mutedCaption: {
    fontSize: 12.5,
    color: '#8696a0',
    textAlign: 'center',
  },
  errorText: {
    fontSize: 12.5,
    color: '#f15c6d',
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  mediaFallbackBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 16,
  },
  mediaTypeBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: '#25d366',
    textTransform: 'uppercase',
  },
  mediaFileName: {
    fontSize: 13.5,
    color: '#e9edef',
    textAlign: 'center',
  },
  mediaActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  openExternalBtn: {
    borderRadius: 8,
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#2a3942',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  openExternalBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#25d366',
  },
  nextItemBtn: {
    borderRadius: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  nextItemBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0b141a',
  },
})
