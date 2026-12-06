import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Megaphone } from 'lucide-react-native'
import { getChatMessages, listChats, type ChatInfo, type MessageInfo } from '../../api/chat'
import type { NewsletterMetadata } from '../../api/newsletter'
import { sendText } from '../../api/send'
import { getUserAvatar } from '../../api/user'
import { ChatControls } from '../../features/chat/chat-controls'
import { chatListQueryKey, chatMessagesQueryKey } from '../../features/chat/device-scope'
import { chatDisplayName, senderDisplayName } from '../../features/chat/display-name'
import { FormattedText } from '../../features/chat/formatted-text'
import { MessageMedia } from '../../features/chat/message-media'
import { channelName, useFollowedNewsletters } from '../../features/newsletter/channel'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useNetInfoOnline } from '../../hooks/use-net-info-online'
import { isUpdatesEvent, onWsEvent } from '../../lib/events'
import { isZeroTime } from '../../lib/format'
import { connectionPlaceholder, trackedQueryFn } from '../../lib/private-query'
import { useConnection } from '../../stores/connection'

const MESSAGE_PAGE_SIZE = 30
const FULL_LIST_FILTERS = { search: '', hasMedia: false, offset: 0 }
const MESSAGE_FILTERS = { search: '', mediaOnly: false, offset: 0 }
const countFormat = new Intl.NumberFormat(undefined, { notation: 'compact' })
const shortDayMonthYearFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

function isNewsletterChannel(chat: ChatInfo): boolean {
  return chat.jid.toLowerCase().endsWith('@newsletter')
}

function resolveNewsletterTitle(chat: ChatInfo, meta?: NewsletterMetadata): string {
  if (meta) {
    return channelName(meta)
  }
  if (chat.name?.trim()) {
    return chat.name.trim()
  }
  const display = chatDisplayName(chat)
  return display && display !== chat.jid ? display : chat.jid.split('@')[0] || chat.jid
}

function resolveNewsletterFollowersLabel(meta?: NewsletterMetadata): string | null {
  const subscribers = Number(meta?.thread_metadata?.subscribers_count)
  if (subscribers > 0) {
    return `${countFormat.format(subscribers)} followers`
  }
  return null
}

function resolveNewsletterSubtitle(meta?: NewsletterMetadata): string {
  return resolveNewsletterFollowersLabel(meta) ?? 'Channel'
}

function sortMessagesChronologically(messages: MessageInfo[]): MessageInfo[] {
  return [...messages].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
}

function formatClockHHmm(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

function formatChannelRelativeTime(timestamp: string | undefined): string {
  if (!timestamp || isZeroTime(timestamp)) return ''
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) return ''

  const diffMs = Math.max(0, Date.now() - parsed.getTime())
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffSeconds < 60) return 'now'
  if (diffMinutes < 60) return `${diffMinutes}min`
  if (diffHours < 24) return `${diffHours}h`
  if (diffDays < 7) return `${diffDays}d`
  return shortDayMonthYearFormat.format(parsed)
}

function formatChannelMessageMetaTime(timestamp: string | undefined): string {
  if (!timestamp || isZeroTime(timestamp)) return ''
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) return ''

  const clock = formatClockHHmm(parsed)
  const diffMs = Math.max(0, Date.now() - parsed.getTime())
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffSeconds < 60) return `now · ${clock}`
  if (diffMinutes < 60) return `${diffMinutes}min · ${clock}`
  if (diffHours < 24) return `${diffHours}h · ${clock}`
  if (diffDays < 7) return `${diffDays}d · ${clock}`
  return `${shortDayMonthYearFormat.format(parsed)} · ${clock}`
}

export function NewsletterAvatar({
  chat,
  meta,
  deviceId,
  size = 40,
  style,
}: {
  chat: ChatInfo
  meta?: NewsletterMetadata
  deviceId: string
  size?: number
  style?: StyleProp<ViewStyle>
}) {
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

export function ChannelDetailPane({
  chat,
  meta,
  deviceId,
}: {
  chat: ChatInfo
  meta?: NewsletterMetadata
  deviceId: string
}) {
  const queryClient = useQueryClient()
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const [draft, setDraft] = useState('')

  const query = useQuery({
    queryKey: chatMessagesQueryKey(deviceId, chat.jid, MESSAGE_FILTERS, connectionId),
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(chat.jid, { limit: MESSAGE_PAGE_SIZE, offset: 0 }, deviceId),
    ),
    enabled: connectionId !== null,
    networkMode: 'offlineFirst',
    refetchOnWindowFocus: networkOnline,
    refetchOnReconnect: true,
    staleTime: 30_000,
    gcTime: 24 * 60 * 60_000,
    placeholderData: connectionPlaceholder<Awaited<ReturnType<typeof getChatMessages>>>(connectionId),
  })

  const { refetch } = query

  useEffect(() => {
    if (!networkOnline) return
    return onWsEvent((event) => {
      if (isUpdatesEvent(String(event.code || ''))) {
        void refetch()
      }
    })
  }, [networkOnline, refetch])

  const messages = useMemo(
    () => sortMessagesChronologically(query.data?.data ?? []),
    [query.data?.data],
  )
  const responseChat = query.data?.chat_info
  const resolvedChat = responseChat?.jid === chat.jid ? { ...chat, ...responseChat } : chat
  const title = resolveNewsletterTitle(resolvedChat, meta)
  const isVerified = meta?.thread_metadata?.verification === 'verified'
  const followersLabel = resolveNewsletterFollowersLabel(meta)

  useEffect(() => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: false })
    })
  }, [chat.jid, messages.length])

  const sendMutation = useActionMutation(
    (message: string) => sendText({ phone: chat.jid, message }),
    {
      successMessage: 'Channel post sent',
      onSuccess: () => {
        setDraft('')
        void queryClient.invalidateQueries({ queryKey: ['chat-messages', deviceId, chat.jid] })
      },
    },
  )

  const onSend = () => {
    const trimmed = draft.trim()
    if (!trimmed || sendMutation.isPending) return
    sendMutation.mutate(trimmed)
  }

  return (
    <View style={styles.detailRoot}>
      <View style={styles.detailHeader}>
        <View style={styles.detailHeaderLeft}>
          <NewsletterAvatar chat={resolvedChat} meta={meta} deviceId={deviceId} size={34} />
          <View style={styles.detailTitleCol}>
            <View style={styles.detailTitleRow}>
              <Text style={styles.detailTitle} numberOfLines={1}>
                {title}
              </Text>
              {isVerified ? <Text style={styles.verifiedBadge}>✓</Text> : null}
            </View>
            {followersLabel ? (
              <Text style={styles.followersText} numberOfLines={1}>
                {followersLabel}
              </Text>
            ) : null}
          </View>
        </View>
        <ChatControls chat={resolvedChat} />
      </View>

      <View style={styles.threadCard}>
        <ScrollView
          ref={scrollRef}
          style={styles.messagesScroll}
          contentContainerStyle={styles.messagesContent}
          keyboardShouldPersistTaps="handled"
        >
          {query.isLoading ? (
            <View style={styles.centerPad}>
              <ActivityIndicator size="small" color="#25d366" />
            </View>
          ) : messages.length === 0 ? (
            <Text style={styles.emptyDetailText}>No channel updates found.</Text>
          ) : (
            messages.map((msg) => {
              const outgoing = Boolean(msg.is_from_me)
              return (
                <View
                  key={msg.id}
                  style={[
                    styles.msgRow,
                    outgoing ? styles.msgRowOutgoing : styles.msgRowIncoming,
                  ]}
                >
                  <View
                    style={[
                      styles.bubble,
                      outgoing ? styles.bubbleOutgoing : styles.bubbleIncoming,
                    ]}
                  >
                    {!outgoing ? (
                      <Text style={styles.senderName} numberOfLines={1}>
                        {senderDisplayName(msg)}
                      </Text>
                    ) : null}
                    {msg.content ? <FormattedText text={msg.content} /> : null}
                    {msg.media_type ? <MessageMedia message={msg} deviceId={deviceId} /> : null}
                  </View>
                  <Text style={styles.msgMeta}>{formatChannelMessageMetaTime(msg.timestamp)}</Text>
                </View>
              )
            })
          )}
        </ScrollView>

        <View style={styles.composerWrap}>
          <TextInput
            style={styles.composerInput}
            placeholder="Post to channel..."
            placeholderTextColor="#8696a0"
            value={draft}
            onChangeText={setDraft}
            returnKeyType="send"
            onSubmitEditing={onSend}
          />
          <TouchableOpacity
            style={[
              styles.sendBtn,
              draft.trim().length > 0 && !sendMutation.isPending && styles.sendBtnReady,
            ]}
            disabled={sendMutation.isPending || !draft.trim()}
            onPress={onSend}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Post to channel"
          >
            {sendMutation.isPending ? (
              <ActivityIndicator size="small" color="#0b141a" />
            ) : (
              <Text
                style={[
                  styles.sendGlyph,
                  draft.trim().length > 0 && styles.sendGlyphReady,
                ]}
              >
                ➤
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  )
}

export function NewsletterChannelSection({
  deviceId,
  selectedJid,
  onSelectChannel,
}: {
  deviceId: string
  selectedJid: string | null
  onSelectChannel: (chat: ChatInfo, meta?: NewsletterMetadata) => void
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const networkOnline = useNetInfoOnline()

  const query = useQuery({
    queryKey: chatListQueryKey(deviceId, FULL_LIST_FILTERS, connectionId),
    queryFn: trackedQueryFn(connectionId, () => listChats({ limit: 150, offset: 0 }, deviceId)),
    enabled: Boolean(deviceId) && connectionId !== null,
    networkMode: 'offlineFirst',
    refetchOnWindowFocus: networkOnline,
    refetchOnReconnect: true,
    staleTime: 5 * 60_000,
    gcTime: 24 * 60 * 60_000,
    placeholderData: connectionPlaceholder<Awaited<ReturnType<typeof listChats>>>(connectionId),
  })

  const newslettersQuery = useFollowedNewsletters()
  const { refetch } = query

  useEffect(() => {
    if (!networkOnline) return
    return onWsEvent((event) => {
      if (isUpdatesEvent(String(event.code || ''))) {
        void refetch()
      }
    })
  }, [networkOnline, refetch])

  const newsletterMetaByJid = useMemo(() => {
    const map = new Map<string, NewsletterMetadata>()
    const items = newslettersQuery.data?.data ?? []
    for (const item of items) {
      if (item.id) {
        map.set(item.id.toLowerCase(), item)
      }
    }
    return map
  }, [newslettersQuery.data?.data])

  const allItems = query.data?.data ?? []

  const channelChats = useMemo(() => {
    const byJid = new Map<string, ChatInfo>()

    for (const chat of allItems) {
      if (isNewsletterChannel(chat)) {
        const meta = newsletterMetaByJid.get(chat.jid.toLowerCase())
        byJid.set(chat.jid.toLowerCase(), {
          ...chat,
          name: chat.name || (meta ? channelName(meta) : chat.name),
        })
      }
    }

    for (const [jidKey, meta] of newsletterMetaByJid.entries()) {
      if (!byJid.has(jidKey)) {
        byJid.set(jidKey, {
          jid: meta.id,
          name: channelName(meta),
          last_message_time: '',
          ephemeral_expiration: 0,
          created_at: '',
          updated_at: '',
          archived: false,
        })
      }
    }

    return Array.from(byJid.values())
  }, [allItems, newsletterMetaByJid])

  return (
    <View style={styles.sectionRoot}>
      <Text style={styles.sectionLabel}>Channels</Text>

      {query.isLoading || newslettersQuery.isLoading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color="#25d366" />
        </View>
      ) : channelChats.length === 0 ? (
        <Text style={styles.emptyListText}>No channels yet.</Text>
      ) : (
        channelChats.map((chat) => {
          const meta = newsletterMetaByJid.get(chat.jid.toLowerCase())
          const title = resolveNewsletterTitle(chat, meta)
          const subtitle = resolveNewsletterSubtitle(meta)
          const isVerified = meta?.thread_metadata?.verification === 'verified'
          const isSelected = selectedJid === chat.jid

          return (
            <TouchableOpacity
              key={chat.jid}
              style={[styles.channelItem, isSelected && styles.channelItemActive]}
              onPress={() => onSelectChannel(chat, meta)}
              activeOpacity={0.75}
            >
              <NewsletterAvatar chat={chat} meta={meta} deviceId={deviceId} size={42} />

              <View style={styles.channelInfo}>
                <View style={styles.channelTopRow}>
                  <View style={styles.channelTitleWrap}>
                    <Text style={styles.channelName} numberOfLines={1}>
                      {title}
                    </Text>
                    {isVerified ? <Text style={styles.verifiedSmall}>✓</Text> : null}
                  </View>
                  <Text style={styles.channelTime}>
                    {formatChannelRelativeTime(chat.last_message_time)}
                  </Text>
                </View>

                <Text style={styles.channelPreview} numberOfLines={1}>
                  {subtitle}
                </Text>
              </View>
            </TouchableOpacity>
          )
        })
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  sectionRoot: {
    flexDirection: 'column',
    gap: 4,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: '#8696a0',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  loadingRow: {
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyListText: {
    fontSize: 12,
    color: '#8696a0',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  channelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  channelItemActive: {
    backgroundColor: '#202c33',
  },
  channelInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  channelTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  channelTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 0,
  },
  channelName: {
    flexShrink: 1,
    fontSize: 14.5,
    fontWeight: '500',
    color: '#e9edef',
  },
  verifiedSmall: {
    fontSize: 12,
    fontWeight: '700',
    color: '#25d366',
  },
  channelTime: {
    fontSize: 11.5,
    color: '#8696a0',
  },
  channelPreview: {
    fontSize: 12.5,
    color: '#8696a0',
  },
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
  detailRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
    gap: 10,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  detailHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  detailTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  detailTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailTitle: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#e9edef',
  },
  verifiedBadge: {
    fontSize: 13,
    fontWeight: '700',
    color: '#25d366',
  },
  followersText: {
    fontSize: 11.5,
    color: '#8696a0',
  },
  threadCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    overflow: 'hidden',
  },
  messagesScroll: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  messagesContent: {
    padding: 12,
    gap: 10,
  },
  centerPad: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyDetailText: {
    padding: 24,
    textAlign: 'center',
    fontSize: 13.5,
    color: '#8696a0',
  },
  msgRow: {
    maxWidth: '84%',
    gap: 3,
  },
  msgRowIncoming: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  msgRowOutgoing: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  bubble: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 4,
  },
  bubbleIncoming: {
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#2a3942',
  },
  bubbleOutgoing: {
    backgroundColor: '#005c4b',
  },
  senderName: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: '#8696a0',
    marginBottom: 2,
  },
  msgMeta: {
    fontSize: 10.5,
    color: '#8696a0',
    paddingHorizontal: 2,
  },
  composerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#111b21',
    borderTopWidth: 1,
    borderTopColor: '#222e35',
    padding: 10,
  },
  composerInput: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#202c33',
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#e9edef',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2a3942',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnReady: {
    backgroundColor: '#25d366',
  },
  sendGlyph: {
    fontSize: 15,
    color: '#8696a0',
  },
  sendGlyphReady: {
    color: '#0b141a',
    fontWeight: '700',
  },
})
