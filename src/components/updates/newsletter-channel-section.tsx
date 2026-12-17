import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import type { ChatInfo } from '../../api/chat'
import type { NewsletterMetadata } from '../../api/newsletter'
import {
  formatChannelRelativeTime,
  resolveNewsletterSubtitle,
  resolveNewsletterTitle,
} from '../../features/update/newsletter-helpers'
import { useNewsletterChannels } from '../../hooks/use-newsletter-channels'
import { ChannelDetailPane } from '../ui/update/ChannelDetailPane'
import { NewsletterAvatar } from '../ui/update/NewsletterAvatar'

export { ChannelDetailPane, NewsletterAvatar }

export interface NewsletterChannelSectionProps {
  deviceId: string
  selectedJid: string | null
  onSelectChannel: (chat: ChatInfo, meta?: NewsletterMetadata) => void
}

export function NewsletterChannelSection({
  deviceId,
  selectedJid,
  onSelectChannel,
}: NewsletterChannelSectionProps) {
  const { isLoading, channelChats, newsletterMetaByJid } =
    useNewsletterChannels(deviceId)

  return (
    <View style={styles.sectionRoot}>
      <Text style={styles.sectionLabel}>Channels</Text>

      {isLoading ? (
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
              <NewsletterAvatar
                chat={chat}
                meta={meta}
                deviceId={deviceId}
                size={42}
              />

              <View style={styles.channelInfo}>
                <View style={styles.channelTopRow}>
                  <View style={styles.channelTitleWrap}>
                    <Text style={styles.channelName} numberOfLines={1}>
                      {title}
                    </Text>
                    {isVerified ? (
                      <Text style={styles.verifiedSmall}>✓</Text>
                    ) : null}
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
})
