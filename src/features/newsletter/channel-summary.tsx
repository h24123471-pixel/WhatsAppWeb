import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { followNewsletter, type NewsletterMetadata } from '../../api/newsletter'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { formatDay } from '../../lib/format'
import { channelName, useFollowedNewsletters } from './channel'

const countFormat = new Intl.NumberFormat(undefined, { notation: 'compact' })

export function ChannelSummary({ channel }: { channel: NewsletterMetadata }) {
  const meta = channel.thread_metadata
  const subscribers = Number(meta?.subscribers_count)
  const created = Number(meta?.creation_time)
  const details = [
    subscribers > 0 && `${countFormat.format(subscribers)} followers`,
    channel.viewer_metadata?.role,
    created > 0 && formatDay(new Date(created * 1000).toISOString()),
  ].filter(Boolean)
  const state = channel.state?.type

  return (
    <View style={styles.summaryContainer}>
      <View style={styles.titleRow}>
        <Text style={styles.titleText} numberOfLines={1} ellipsizeMode="tail">
          {channelName(channel)}
        </Text>
        {meta?.verification === 'verified' ? (
          <Text style={styles.verifiedBadge} accessibilityLabel="Verified">
            ✓
          </Text>
        ) : null}
        {state && state !== 'active' ? (
          <View style={styles.stateBadge}>
            <Text style={styles.stateBadgeText}>{state}</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.idText} selectable numberOfLines={1} ellipsizeMode="tail">
        {channel.id.split('@')[0]}
      </Text>

      {details.length > 0 ? (
        <Text style={styles.detailsText} numberOfLines={1} ellipsizeMode="tail">
          {details.join(' · ')}
        </Text>
      ) : null}
    </View>
  )
}

export function FollowButton({ newsletterId }: { newsletterId: string }) {
  const queryClient = useQueryClient()
  const followed = useFollowedNewsletters()
  const follow = useActionMutation(followNewsletter, {
    successMessage: 'Following channel',
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['newsletters'] })
    },
  })

  if (followed.data?.data?.some((item) => item.id === newsletterId)) {
    return (
      <View style={styles.followingPill}>
        <Text style={styles.followingText}>Following</Text>
      </View>
    )
  }

  return (
    <TouchableOpacity
      style={[styles.followBtn, follow.isPending && styles.btnDisabled]}
      disabled={follow.isPending}
      onPress={() => follow.mutate(newsletterId)}
      activeOpacity={0.8}
    >
      {follow.isPending ? <ActivityIndicator size="small" color="#25d366" /> : null}
      <Text style={styles.followBtnText}>Follow</Text>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  summaryContainer: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  titleText: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#e9edef',
  },
  verifiedBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: '#25d366',
  },
  stateBadge: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(241, 92, 109, 0.45)',
    backgroundColor: 'rgba(241, 92, 109, 0.14)',
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  stateBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#f15c6d',
  },
  idText: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: '#8696a0',
  },
  detailsText: {
    fontSize: 12,
    color: '#8696a0',
  },
  followingPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.35)',
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  followingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#25d366',
  },
  followBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignSelf: 'flex-start',
  },
  followBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#e9edef',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})
