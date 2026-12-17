import { useState } from 'react'
import {
  ActivityIndicator, 
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query'
import {
  downloadNewsletterMedia,
  getNewsletterMessageUpdates,
  getNewsletterMessages,
  type NewsletterMessage,
  type NewsletterMessagesResponse,
  type NewsletterMetadata,
} from '../../api/newsletter'
import { MessageComposer } from '../../components/chats/message-composer'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useAppInfo } from '../../hooks/use-app-info'
import { useSelectedDevice } from '../../hooks/use-device-guard'
import { toApiError } from '../../lib/api-error'
import { formatBytes, formatDate } from '../../lib/format'
import { trackedQueryFn } from '../../lib/private-query'
import { rerootServerUrl } from '../../lib/url'
import { useConnection } from '../../stores/connection'
import { useScheduleDraft } from '../send/use-schedule-draft'
import { channelName, isChannelAdmin } from './channel'
import { LiveUpdatesSwitch } from './live-updates'

const PAGE_SIZE = 20

export type OpenExternalMediaHandler = (url: string, filename?: string) => void | Promise<void>

export function ChannelMessagesSheet({
  channel,
  onOpenChange,
  onOpenMedia,
}: {
  channel: NewsletterMetadata | null
  onOpenChange: (open: boolean) => void
  onOpenMedia?: OpenExternalMediaHandler
}) {
  const canCompose = isChannelAdmin(channel)

  return (
    <Modal
      visible={Boolean(channel)}
      transparent
      animationType="slide"
      onRequestClose={() => onOpenChange(false)}
    >
      <Pressable style={styles.backdrop} onPress={() => onOpenChange(false)}>
        <Pressable style={styles.sheetCard} onPress={() => {}}>
          <View style={styles.sheetHeader}>
            <View style={styles.headerTextCol}>
              <Text style={styles.sheetTitle} numberOfLines={1} ellipsizeMode="tail">
                {channel ? channelName(channel) : 'Channel'}
              </Text>
              {channel?.id ? (
                <Text style={styles.sheetSubtitle} selectable numberOfLines={1} ellipsizeMode="tail">
                  {channel.id}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => onOpenChange(false)}
              activeOpacity={0.8}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.sheetBody} contentContainerStyle={styles.sheetContent}>
            {channel ? (
              <ChannelMessages
                key={channel.id}
                newsletterId={channel.id}
                canCompose={canCompose}
                onOpenMedia={onOpenMedia}
              />
            ) : null}
          </ScrollView>

          {channel && canCompose ? (
            <ChannelComposeSection key={`compose-${channel.id}`} newsletterId={channel.id} />
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function ChannelComposeSection({ newsletterId }: { newsletterId: string }) {
  const [draft, setDraft] = useState('')
  const [isSending, setIsSending] = useState(false)
  const { draft: scheduleDraft, patch: patchSchedule } = useScheduleDraft()

  const handleSendMessage = (trimmedMessage: string) => {
    if (!trimmedMessage || isSending) return
    setIsSending(true)
    try {
      // Unganisha API ya kutuma ujumbe wa channel hapa (kwa mfano sendNewsletterMessage)
      Alert.alert('Channel Compose', `Ready to send to ${newsletterId}: ${trimmedMessage}`)
      setDraft('')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <View style={styles.composeFooter}>
      <MessageComposer
        canCompose={true}
        draft={draft}
        onDraftChange={setDraft}
        onSendMessage={handleSendMessage}
        isSending={isSending}
        scheduleDraft={scheduleDraft}
        onPatchSchedule={patchSchedule}
      />
    </View>
  )
}

function ChannelMessages({
  newsletterId,
  canCompose,
  onOpenMedia,
}: {
  newsletterId: string
  canCompose: boolean
  onOpenMedia?: OpenExternalMediaHandler
}) {
  const device = useSelectedDevice()
  const connectionId = useConnection(
    (state: ReturnType<typeof useConnection.getState>) => state.connectionId,
  )
  const queryClient = useQueryClient()
  const queryKey = ['newsletter-messages', device, newsletterId, connectionId]

  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) =>
      trackedQueryFn(connectionId, () =>
        getNewsletterMessages({ newsletter_id: newsletterId, count: PAGE_SIZE, before: pageParam }),
      )(),
    enabled: connectionId !== null,
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) =>
      last.data.length < PAGE_SIZE
        ? undefined
        : Math.min(...last.data.map((message) => message.server_id)),
  })

  const messages = (query.data?.pages.flatMap((page) => page.data) ?? []).sort(
    (a, b) => b.server_id - a.server_id,
  )

  const refresh = useActionMutation(
    (_: void) => {
      // message-updates only takes a lower bound and returns at most 100, so aim it
      // at the newest 100 posts rather than paging blindly.
      const newest = messages.slice(0, 100)
      return getNewsletterMessageUpdates({
        newsletter_id: newsletterId,
        after: Math.max(1, newest[newest.length - 1].server_id - 1),
        // The maximum, so posts newer than the loaded ones can't crowd out loaded rows.
        count: 100,
      })
    },
    {
      successMessage: (result) => `Counters refreshed for ${result.data.length} messages`,
      // Written into the cached pages, so a later refetch replaces them with newer counts.
      onSuccess: (result) => {
        const updates = new Map(result.data.map((message) => [message.server_id, message]))
        queryClient.setQueryData<InfiniteData<NewsletterMessagesResponse>>(
          queryKey,
          (data) =>
            data && {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                data: page.data.map((message) => {
                  const update = updates.get(message.server_id)
                  return update
                    ? {
                        ...message,
                        views_count: update.views_count,
                        forwards_count: update.forwards_count,
                        reaction_counts: update.reaction_counts,
                      }
                    : message
                }),
              })),
            },
        )
      },
    },
  )

  const canRefreshCounters = !refresh.isPending && messages.length > 0

  return (
    <View style={styles.messagesContainer}>
      <View style={styles.toolbarRow}>
        <LiveUpdatesSwitch newsletterId={newsletterId} />
        <TouchableOpacity
          style={[styles.refreshBtn, !canRefreshCounters && styles.btnDisabled]}
          disabled={!canRefreshCounters}
          onPress={() => refresh.mutate()}
          activeOpacity={0.8}
        >
          {refresh.isPending ? (
            <ActivityIndicator size="small" color="#e9edef" />
          ) : (
            <Text style={styles.refreshBtnText}>↻ Refresh counters</Text>
          )}
        </TouchableOpacity>
      </View>

      {canCompose ? null : (
        <Text style={styles.mutedText}>View-only channel (Admin or Owner required to post).</Text>
      )}

      {query.isLoading ? <View style={styles.skeletonBox} /> : null}

      {query.error ? (
        <Text style={styles.errorText}>{toApiError(query.error).message}</Text>
      ) : null}

      {query.isSuccess && messages.length === 0 ? (
        <Text style={styles.mutedText}>No recent posts.</Text>
      ) : null}

      {messages.length > 0 ? (
        <View style={styles.listCard}>
          {messages.map((message, index) => (
            <MessageRow
              key={message.server_id}
              newsletterId={newsletterId}
              message={message}
              onOpenMedia={onOpenMedia}
              isLast={index === messages.length - 1}
            />
          ))}
        </View>
      ) : null}

      {query.hasNextPage ? (
        <TouchableOpacity
          style={[styles.loadMoreBtn, query.isFetchingNextPage && styles.btnDisabled]}
          disabled={query.isFetchingNextPage}
          onPress={() => void query.fetchNextPage()}
          activeOpacity={0.8}
        >
          {query.isFetchingNextPage ? (
            <ActivityIndicator size="small" color="#e9edef" />
          ) : null}
          <Text style={styles.loadMoreText}>Load older</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  )
}

function MessageRow({
  newsletterId,
  message,
  onOpenMedia,
  isLast = false,
}: {
  newsletterId: string
  message: NewsletterMessage
  onOpenMedia?: OpenExternalMediaHandler
  isLast?: boolean
}) {
  const reactions = Object.entries(message.reaction_counts ?? {})

  return (
    <View style={[styles.messageRow, !isLast && styles.rowBorder]}>
      <View style={styles.metaLine}>
        <Text style={styles.serverIdText}>#{message.server_id}</Text>
        {message.type ? (
          <View style={styles.typeBadge}>
            <Text style={styles.typeBadgeText}>{message.type}</Text>
          </View>
        ) : null}
        {message.timestamp ? (
          <Text style={styles.timestampText}>{formatDate(message.timestamp)}</Text>
        ) : null}
      </View>

      {message.text ? <Text style={styles.bodyText}>{message.text}</Text> : null}

      {message.type === 'media' ? (
        <NewsletterMedia
          newsletterId={newsletterId}
          serverId={message.server_id}
          onOpenMedia={onOpenMedia}
        />
      ) : null}

      <View style={styles.countersRow}>
        {message.views_count > 0 ? (
          <Text style={styles.counterText}>👁 {message.views_count}</Text>
        ) : null}
        <Text style={styles.counterText}>↪ {message.forwards_count}</Text>
        {reactions.map(([emoji, count]) => (
          <Text key={emoji} style={styles.counterText}>
            {emoji} {count}
          </Text>
        ))}
      </View>
    </View>
  )
}

function NewsletterMedia({
  newsletterId,
  serverId,
  onOpenMedia,
}: {
  newsletterId: string
  serverId: number
  onOpenMedia?: OpenExternalMediaHandler
}) {
  const [open, setOpen] = useState(false)
  const device = useSelectedDevice()
  const baseUrl = useConnection(
    (state: ReturnType<typeof useConnection.getState>) => state.baseUrl,
  )
  const connectionId = useConnection((state: { connectionId: any }) => state.connectionId)
  const { data: info } = useAppInfo()

  const query = useQuery({
    queryKey: ['newsletter-media', device, newsletterId, serverId, connectionId],
    queryFn: trackedQueryFn(connectionId, () => downloadNewsletterMedia(newsletterId, serverId)),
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
        <Text style={styles.downloadBtnText}>↓ Download media</Text>
      </TouchableOpacity>
    )
  }

  if (query.isLoading) {
    return <ActivityIndicator size="small" color="#25d366" />
  }

  if (query.isError || !query.data) {
    return (
      <View style={styles.mediaErrorRow}>
        <Text style={styles.errorText}>
          {query.error ? toApiError(query.error).message : 'Download failed'}
        </Text>
        <TouchableOpacity
          style={[styles.retryBtn, query.isFetching && styles.btnDisabled]}
          disabled={query.isFetching}
          onPress={() => void query.refetch()}
          activeOpacity={0.8}
        >
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    )
  }

  const src = rerootServerUrl(baseUrl ?? '', query.data.file_path, info?.base_path ?? '')
  const type = query.data.media_type

  if (type === 'image' || type === 'sticker') {
    return (
      <Image
        source={{ uri: src }}
        style={styles.mediaImage}
        resizeMode="contain"
        accessibilityLabel={query.data.filename}
      />
    )
  }

  return (
    <TouchableOpacity
      style={styles.attachmentBtn}
      onPress={() => {
        if (onOpenMedia) void onOpenMedia(src, query.data?.filename)
      }}
      activeOpacity={0.8}
    >
      <Text style={styles.attachmentText} numberOfLines={1} ellipsizeMode="middle">
        {query.data.filename || `${type || 'Media'} file`} · {formatBytes(query.data.file_size)}
      </Text>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.82)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    maxHeight: '88%',
    backgroundColor: '#0b141a',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#e9edef',
  },
  sheetSubtitle: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: '#8696a0',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 14,
    color: '#e9edef',
    fontWeight: '600',
  },
  sheetBody: {
    flexGrow: 0,
  },
  sheetContent: {
    padding: 16,
    paddingBottom: 28,
  },
  composeFooter: {
    borderTopWidth: 1,
    borderTopColor: '#222e35',
    backgroundColor: '#111b21',
  },
  messagesContainer: {
    flexDirection: 'column',
    gap: 14,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#e9edef',
  },
  skeletonBox: {
    height: 150,
    borderRadius: 10,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    opacity: 0.65,
  },
  errorText: {
    fontSize: 13,
    color: '#f15c6d',
    flexShrink: 1,
  },
  mutedText: {
    fontSize: 13,
    color: '#8696a0',
  },
  listCard: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 12,
  },
  messageRow: {
    flexDirection: 'column',
    gap: 6,
    paddingVertical: 12,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  serverIdText: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: '#8696a0',
  },
  typeBadge: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 8,
    paddingVertical: 1,
  },
  typeBadgeText: {
    fontSize: 11,
    color: '#25d366',
    fontWeight: '500',
  },
  timestampText: {
    fontSize: 11,
    color: '#8696a0',
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#e9edef',
  },
  countersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 2,
  },
  counterText: {
    fontSize: 12,
    color: '#8696a0',
  },
  downloadBtn: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  downloadBtnText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#25d366',
  },
  mediaErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  retryBtn: {
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  retryBtnText: {
    fontSize: 12,
    color: '#e9edef',
    fontWeight: '500',
  },
  mediaImage: {
    width: '100%',
    maxWidth: 320,
    height: 220,
    borderRadius: 8,
    backgroundColor: '#202c33',
  },
  attachmentBtn: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.35)',
    backgroundColor: 'rgba(37, 211, 102, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  attachmentText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#25d366',
  },
  loadMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  loadMoreText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})
