import { useState } from 'react'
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
import { downloadMedia } from '../../api/message'
import { messageMediaQueryKey } from './device-scope'
import { useAppInfo } from '../../hooks/use-app-info'
import { toApiError } from '../../lib/api-error'
import { formatBytes } from '../../lib/format'
import { trackedQueryFn } from '../../lib/private-query'
import { rerootServerUrl } from '../../lib/url'
import { useConnection } from '../../stores/connection'
import type { MessageInfo } from '../../api/chat'

/** Lazily downloads media for a message and renders it inline once fetched. */
export function MessageMedia({ message, deviceId }: { message: MessageInfo; deviceId: string }) {
  const [open, setOpen] = useState(false)
  const baseUrl = useConnection((state: ReturnType<typeof useConnection.getState>) => state.baseUrl)
  const connectionId = useConnection((state: ReturnType<typeof useConnection.getState>) => state.connectionId)
  const { data: info } = useAppInfo()

  const query = useQuery({
    queryKey: messageMediaQueryKey(deviceId, message.id, message.chat_jid, connectionId),
    queryFn: trackedQueryFn(connectionId, () =>
      downloadMedia(message.id, message.chat_jid, deviceId),
    ),
    enabled: open && connectionId !== null,
    staleTime: Infinity,
    retry: false,
  })

  if (!open) {
    return (
      <TouchableOpacity
        style={styles.downloadBtn}
        onPress={() => setOpen(true)}
        activeOpacity={0.8}
      >
        <Text style={styles.downloadIcon}>⬇</Text>
        <Text style={styles.downloadText}>
          {message.media_type}
          {message.file_length ? ` · ${formatBytes(message.file_length)}` : ''}
        </Text>
      </TouchableOpacity>
    )
  }

  if (query.isLoading) {
    return (
      <View style={styles.loaderBox}>
        <ActivityIndicator size="small" color="#25d366" />
      </View>
    )
  }

  if (query.isError || !query.data) {
    return (
      <Text style={styles.errorText}>
        {query.error ? toApiError(query.error).message : 'Download failed'}
      </Text>
    )
  }

  const src = rerootServerUrl(baseUrl ?? '', query.data.file_path, info?.base_path ?? '')
  const type = message.media_type

  const handleOpenExternal = () => {
    if (src) {
      void Linking.openURL(src)
    }
  }

  return (
    <View style={styles.mediaContainer}>
      {type === 'image' ? (
        <Image
          source={{ uri: src }}
          accessibilityLabel={query.data.filename}
          style={styles.image}
          resizeMode="cover"
        />
      ) : (
        <TouchableOpacity
          style={styles.attachmentCard}
          onPress={handleOpenExternal}
          activeOpacity={0.8}
        >
          <Text style={styles.attachmentIcon}>
            {type === 'video' ? '🎬' : type === 'audio' ? '🎵' : '📎'}
          </Text>
          <View style={styles.attachmentInfo}>
            <Text style={styles.attachmentTitle} numberOfLines={1} ellipsizeMode="tail">
              {query.data.filename || `Open ${type || 'file'}`}
            </Text>
            <Text style={styles.attachmentSub}>Tap to open externally</Text>
          </View>
        </TouchableOpacity>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  downloadBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  downloadIcon: {
    fontSize: 13,
    color: '#25d366',
  },
  downloadText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  loaderBox: {
    marginTop: 4,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  errorText: {
    marginTop: 4,
    fontSize: 12,
    color: '#f15c6d',
  },
  mediaContainer: {
    marginTop: 4,
  },
  image: {
    width: 240,
    height: 240,
    borderRadius: 8,
    backgroundColor: '#111b21',
  },
  attachmentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  attachmentIcon: {
    fontSize: 18,
  },
  attachmentInfo: {
    flex: 1,
    flexDirection: 'column',
    gap: 2,
  },
  attachmentTitle: {
    fontSize: 13,
    fontWeight: '500',
    color: '#25d366',
  },
  attachmentSub: {
    fontSize: 11,
    color: '#8696a0',
  },
})
