import {
  ActivityIndicator,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import {
  listLiveUpdates,
  subscribeLiveUpdates,
  unsubscribeLiveUpdates,
  type LiveUpdatesSubscription,
} from '../../api/newsletter'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useSelectedDevice } from '../../hooks/use-device-guard'
import { toApiError } from '../../lib/api-error'
import { formatDate } from '../../lib/format'
import { usePrivateQuery } from '../../lib/private-query'
import { channelName, useFollowedNewsletters } from './channel'

function useLiveUpdates() {
  const device = useSelectedDevice()
  return usePrivateQuery({
    queryKey: ['newsletter-live-updates', device],
    queryFn: listLiveUpdates,
    enabled: Boolean(device),
    // GOWA renews each subscription about every 90 seconds
    refetchInterval: 30_000,
  })
}

function useStopLiveUpdates() {
  const queryClient = useQueryClient()
  return useActionMutation(unsubscribeLiveUpdates, {
    successMessage: 'Live updates stopped',
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['newsletter-live-updates'] })
    },
  })
}

export function LiveUpdatesSwitch({ newsletterId }: { newsletterId: string }) {
  const queryClient = useQueryClient()
  const live = useLiveUpdates()
  const stop = useStopLiveUpdates()
  const start = useActionMutation(subscribeLiveUpdates, {
    successMessage: 'Live updates on',
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['newsletter-live-updates'] })
    },
  })
  const active = live.data?.some((item) => item.newsletter_id === newsletterId) ?? false
  const disabled = live.isLoading || start.isPending || stop.isPending

  return (
    <View style={styles.switchRow}>
      <Switch
        value={active}
        disabled={disabled}
        onValueChange={(on) => (on ? start : stop).mutate(newsletterId)}
        trackColor={{ false: '#2a3942', true: '#128c7e' }}
        thumbColor={active ? '#25d366' : '#8696a0'}
      />
      <Text style={styles.switchLabel}>Live updates</Text>
    </View>
  )
}

export function LiveUpdatesList() {
  const live = useLiveUpdates()
  const followed = useFollowedNewsletters()

  if (live.isLoading) {
    return <View style={styles.skeletonBox} />
  }

  if (live.error) {
    return <Text style={styles.errorText}>{toApiError(live.error).message}</Text>
  }

  const items = live.data ?? []
  if (items.length === 0) {
    return (
      <Text style={styles.mutedText}>
        None running. Turn them on from a channel's messages; counter changes arrive as
        newsletter.message webhooks.
      </Text>
    )
  }

  const names = new Map(followed.data?.data?.map((item) => [item.id, channelName(item)]))

  return (
    <View style={styles.listCard}>
      {items.map((item, index) => (
        <LiveUpdateRow
          key={item.newsletter_id}
          item={item}
          name={names.get(item.newsletter_id)}
          isLast={index === items.length - 1}
        />
      ))}
    </View>
  )
}

function LiveUpdateRow({
  item,
  name,
  isLast = false,
}: {
  item: LiveUpdatesSubscription
  name?: string
  isLast?: boolean
}) {
  const stop = useStopLiveUpdates()

  return (
    <View style={[styles.row, !isLast && styles.rowBorder]}>
      <View style={styles.rowBody}>
        {name ? (
          <Text style={styles.channelTitle} numberOfLines={1} ellipsizeMode="tail">
            {name}
          </Text>
        ) : null}
        <Text style={styles.idText} selectable numberOfLines={1} ellipsizeMode="tail">
          {item.newsletter_id.split('@')[0]}
        </Text>
        <Text style={styles.metaText}>
          Renewed {formatDate(item.renewed_at)} · expires {formatDate(item.expires_at)}
        </Text>
        {item.last_error ? <Text style={styles.errorText}>{item.last_error}</Text> : null}
      </View>

      <TouchableOpacity
        style={[styles.stopBtn, stop.isPending && styles.btnDisabled]}
        disabled={stop.isPending}
        onPress={() => stop.mutate(item.newsletter_id)}
        activeOpacity={0.8}
      >
        {stop.isPending ? <ActivityIndicator size="small" color="#f15c6d" /> : null}
        <Text style={styles.stopBtnText}>Stop</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switchLabel: {
    fontSize: 13,
    color: '#e9edef',
  },
  skeletonBox: {
    height: 64,
    borderRadius: 10,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    opacity: 0.65,
  },
  errorText: {
    fontSize: 12,
    color: '#f15c6d',
  },
  mutedText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#8696a0',
  },
  listCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  rowBody: {
    flex: 1,
    gap: 3,
  },
  channelTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e9edef',
  },
  idText: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: '#8696a0',
  },
  metaText: {
    fontSize: 11,
    color: '#8696a0',
  },
  stopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(241, 92, 109, 0.45)',
    backgroundColor: 'rgba(241, 92, 109, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  stopBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#f15c6d',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})
