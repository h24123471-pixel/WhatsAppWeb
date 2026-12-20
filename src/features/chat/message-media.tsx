import { useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Image,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg'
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

type StickerOrMediaKind =
  | 'image'
  | 'sticker'
  | 'video-sticker'
  | 'video'
  | 'audio'
  | 'file'

function detectMediaKind(
  mediaType?: string,
  filename?: string,
  filePath?: string,
): StickerOrMediaKind {
  const t = (mediaType || '').toLowerCase()
  const target = `${filename || ''} ${filePath || ''}`.toLowerCase()

  if (
    t.includes('sticker') &&
    (t.includes('video') ||
      t.includes('webm') ||
      t.includes('mp4') ||
      target.includes('.webm') ||
      target.includes('.mp4'))
  ) {
    return 'video-sticker'
  }
  if (t.includes('sticker') || target.includes('.webp')) {
    return 'sticker'
  }
  if (
    t === 'image' ||
    target.endsWith('.png') ||
    target.endsWith('.jpg') ||
    target.endsWith('.jpeg')
  ) {
    return 'image'
  }
  if (
    t === 'video' ||
    target.endsWith('.mp4') ||
    target.endsWith('.mov') ||
    target.endsWith('.webm')
  ) {
    return 'video'
  }
  if (
    t === 'audio' ||
    target.endsWith('.ogg') ||
    target.endsWith('.opus') ||
    target.endsWith('.mp3')
  ) {
    return 'audio'
  }
  return 'file'
}

function MediaKindSvgIcon({ kind }: { kind: StickerOrMediaKind }) {
  if (kind === 'video-sticker' || kind === 'video') {
    return (
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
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

  if (kind === 'sticker') {
    return (
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 3a9 9 0 1 0 9 9c0-.4-.03-.8-.08-1.2L15 17l-6-6 6.2-5.92A8.95 8.95 0 0 0 12 3Z"
          stroke="#25d366"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <Circle cx={9.5} cy={10.5} r={1.2} fill="#25d366" />
        <Circle cx={14.5} cy={10.5} r={1.2} fill="#25d366" />
      </Svg>
    )
  }

  if (kind === 'audio') {
    return (
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path
          d="M9 18V5l12-2v13"
          stroke="#25d366"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx={6} cy={18} r={3} stroke="#25d366" strokeWidth={2} />
        <Circle cx={18} cy={16} r={3} stroke="#25d366" strokeWidth={2} />
      </Svg>
    )
  }

  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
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

function DownloadSvgIcon() {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14"
        stroke="#25d366"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

/** Lazily downloads media for a message and renders it inline once fetched. */
export function MessageMedia({
  message,
  deviceId,
}: {
  message: MessageInfo
  deviceId: string
}) {
  const [open, setOpen] = useState(false)
  const [inlineFailed, setInlineFailed] = useState(false)

  const baseUrl = useConnection(
    (state: ReturnType<typeof useConnection.getState>) => state.baseUrl,
  )
  const connectionId = useConnection(
    (state: ReturnType<typeof useConnection.getState>) => state.connectionId,
  )
  const { data: info } = useAppInfo()

  const query = useQuery({
    queryKey: messageMediaQueryKey(
      deviceId,
      message.id,
      message.chat_jid,
      connectionId,
    ),
    queryFn: trackedQueryFn(connectionId, () =>
      downloadMedia(message.id, message.chat_jid, deviceId),
    ),
    enabled: open && connectionId !== null,
    staleTime: Infinity,
    retry: false,
  })

  const src = useMemo(() => {
    if (!query.data) return ''
    return rerootServerUrl(
      baseUrl ?? '',
      query.data.file_path,
      info?.base_path ?? '',
    )
  }, [baseUrl, info?.base_path, query.data])

  const kind = useMemo(
    () =>
      detectMediaKind(
        message.media_type,
        query.data?.filename,
        query.data?.file_path,
      ),
    [message.media_type, query.data?.filename, query.data?.file_path],
  )

  if (!open) {
    return (
      <TouchableOpacity
        style={styles.downloadBtn}
        onPress={() => {
          setInlineFailed(false)
          setOpen(true)
        }}
        activeOpacity={0.8}
      >
        <DownloadSvgIcon />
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

  const handleOpenExternal = () => {
    if (src) {
      void Linking.openURL(src)
    }
  }

  const canRenderInlineImage =
    Boolean(src) && !inlineFailed && (kind === 'image' || kind === 'sticker')

  return (
    <View style={styles.mediaContainer}>
      {canRenderInlineImage ? (
        <View style={kind === 'sticker' ? styles.stickerWrap : styles.imageWrap}>
          <Image
            source={{ uri: src }}
            accessibilityLabel={query.data.filename}
            style={kind === 'sticker' ? styles.sticker : styles.image}
            resizeMode="contain"
            onError={() => setInlineFailed(true)}
          />
          {kind === 'sticker' ? (
            <View style={styles.stickerBadge}>
              <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                <Circle cx={12} cy={12} r={9} stroke="#e9edef" strokeWidth={2} />
                <Polygon points="10,8.5 16,12 10,15.5" fill="#e9edef" />
              </Svg>
            </View>
          ) : null}
        </View>
      ) : (
        <TouchableOpacity
          style={styles.attachmentCard}
          onPress={handleOpenExternal}
          activeOpacity={0.8}
        >
          <MediaKindSvgIcon kind={kind} />
          <View style={styles.attachmentInfo}>
            <Text
              style={styles.attachmentTitle}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {query.data.filename || `Open ${message.media_type || 'file'}`}
            </Text>
            <Text style={styles.attachmentSub}>
              {kind === 'video-sticker'
                ? 'Video sticker · Tap to open'
                : 'Tap to open externally'}
            </Text>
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
  imageWrap: {
    width: 240,
    height: 240,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#111b21',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  stickerWrap: {
    width: 170,
    height: 170,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sticker: {
    width: '100%',
    height: '100%',
  },
  stickerBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(17, 27, 33, 0.85)',
    borderWidth: 1,
    borderColor: '#2a3942',
    alignItems: 'center',
    justifyContent: 'center',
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
