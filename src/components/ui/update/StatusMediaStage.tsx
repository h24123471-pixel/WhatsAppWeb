import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Image,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import Svg, { Path, Polygon, Rect } from 'react-native-svg'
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

type StatusStageKind = 'image' | 'video' | 'other'

function detectStatusStageKind(
  mediaType?: string,
  filename?: string,
  filePath?: string,
): StatusStageKind {
  const t = (mediaType || '').toLowerCase()
  const target = `${filename || ''} ${filePath || ''}`.toLowerCase()

  if (
    t.includes('video') ||
    target.endsWith('.mp4') ||
    target.endsWith('.mov') ||
    target.endsWith('.webm') ||
    target.endsWith('.m4v')
  ) {
    return 'video'
  }
  if (
    t.includes('image') ||
    target.endsWith('.jpg') ||
    target.endsWith('.jpeg') ||
    target.endsWith('.png') ||
    target.endsWith('.webp')
  ) {
    return 'image'
  }
  return 'other'
}

function StageKindSvgIcon({ kind }: { kind: StatusStageKind }) {
  if (kind === 'video') {
    return (
      <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
        <Rect
          x={2.5}
          y={5}
          width={19}
          height={14}
          rx={3}
          stroke="#25d366"
          strokeWidth={2}
        />
        <Polygon points="10,8.5 16,12 10,15.5" fill="#25d366" />
      </Svg>
    )
  }

  if (kind === 'image') {
    return (
      <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
        <Rect
          x={3}
          y={4.5}
          width={18}
          height={15}
          rx={2.5}
          stroke="#25d366"
          strokeWidth={2}
        />
        <Polygon points="6.5,17 11,11.5 14.5,15 17,12.5 19.5,17" fill="#25d366" />
      </Svg>
    )
  }

  return (
    <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"
        stroke="#25d366"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path d="M14 3v5h5" stroke="#25d366" strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  )
}

export function StatusMediaStage({
  message,
  deviceId,
  onMediaProgress,
  onMediaEnded,
}: StatusMediaStageProps) {
  const [imageFailed, setImageFailed] = useState(false)

  const baseUrl = useConnection((state) => state.baseUrl)
  const connectionId = useConnection((state) => state.connectionId)
  const { data: info } = useAppInfo()
  const chatJid = message.chat_jid || STATUS_BROADCAST_JID

  useEffect(() => {
    setImageFailed(false)
  }, [message.id])

  const query = useQuery({
    queryKey: messageMediaQueryKey(deviceId, message.id, chatJid, connectionId),
    queryFn: trackedQueryFn(connectionId, () =>
      downloadMedia(message.id, chatJid, deviceId),
    ),
    enabled: connectionId !== null && Boolean(message.id),
    networkMode: 'offlineFirst',
    staleTime: Infinity,
    gcTime: 24 * 60 * 60_000,
    notifyOnChangeProps: ['data', 'isLoading', 'isError', 'error'],
    retry: false,
  })

  const src = useMemo(() => {
    if (!query.data?.file_path) return ''
    return rerootServerUrl(baseUrl ?? '', query.data.file_path, info?.base_path ?? '')
  }, [baseUrl, info?.base_path, query.data?.file_path])

  const kind = useMemo(
    () =>
      detectStatusStageKind(
        message.media_type,
        query.data?.filename,
        query.data?.file_path,
      ),
    [message.media_type, query.data?.filename, query.data?.file_path],
  )

  const handleOpenExternal = useCallback(() => {
    if (src) {
      void Linking.openURL(src)
    }
  }, [src])

  const handleNext = useCallback(() => {
    onMediaProgress?.(100)
    onMediaEnded?.()
  }, [onMediaEnded, onMediaProgress])

  if (query.isLoading) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color="#25d366" />
        <Text style={styles.mutedCaption}>
          Loading {message.media_type || 'media'}...
        </Text>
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

  if (kind === 'image' && src && !imageFailed) {
    return (
      <Image
        key={message.id || src}
        source={{ uri: src }}
        onLoad={() => onMediaProgress?.(100)}
        onError={() => {
          setImageFailed(true)
          onMediaProgress?.(100)
        }}
        style={styles.mediaImage}
        resizeMode="contain"
      />
    )
  }

  // Kama unayo package ya video (mf. react-native-video), weka player hapa kwa kind === 'video'
  // na uweke fallback hii ikishindwa au kama hakuna player iliyowekwa.
  return (
    <View style={styles.mediaFallbackBox}>
      <View style={styles.iconRing}>
        <StageKindSvgIcon kind={kind} />
      </View>
      <Text style={styles.mediaTypeBadge}>
        {kind === 'video' ? 'Video status' : message.media_type || 'Attachment'}
      </Text>
      <Text style={styles.mediaFileName} numberOfLines={2}>
        {query.data.filename || message.content || 'Media status item'}
      </Text>
      <View style={styles.mediaActionsRow}>
        {src ? (
          <TouchableOpacity
            style={styles.openExternalBtn}
            onPress={handleOpenExternal}
            activeOpacity={0.8}
          >
            <Text style={styles.openExternalBtnText}>
              {kind === 'video' ? 'Play externally' : 'Open externally'}
            </Text>
          </TouchableOpacity>
        ) : null}
        {onMediaEnded ? (
          <TouchableOpacity
            style={styles.nextItemBtn}
            onPress={handleNext}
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
  iconRing: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#2a3942',
    alignItems: 'center',
    justifyContent: 'center',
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
