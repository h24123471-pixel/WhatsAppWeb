import { useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { unfollowNewsletter, type NewsletterMetadata } from '../../api/newsletter'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { toApiError } from '../../lib/api-error'
import { useFollowedNewsletters } from './channel'
import { ChannelMessagesSheet, type OpenExternalMediaHandler } from './channel-messages-sheet'
import { ChannelSummary } from './channel-summary'

export function NewsletterList({ onOpenMedia }: { onOpenMedia?: OpenExternalMediaHandler }) {
  const { data, isLoading, error } = useFollowedNewsletters()
  const [openChannel, setOpenChannel] = useState<NewsletterMetadata | null>(null)

  if (isLoading) {
    return <View style={styles.skeletonBox} />
  }

  if (error) {
    return <Text style={styles.errorText}>{toApiError(error).message}</Text>
  }

  const items = data?.data ?? []
  if (items.length === 0) {
    return <Text style={styles.mutedText}>No newsletters followed.</Text>
  }

  return (
    <View style={styles.container}>
      <View style={styles.listCard}>
        {items.map((item, index) => (
          <FollowedChannel
            key={item.id}
            channel={item}
            onOpen={() => setOpenChannel(item)}
            isLast={index === items.length - 1}
          />
        ))}
      </View>

      <ChannelMessagesSheet
        channel={openChannel}
        onOpenChange={(open) => {
          if (!open) setOpenChannel(null)
        }}
        onOpenMedia={onOpenMedia}
      />
    </View>
  )
}

function FollowedChannel({
  channel,
  onOpen,
  isLast = false,
}: {
  channel: NewsletterMetadata
  onOpen: () => void
  isLast?: boolean
}) {
  const queryClient = useQueryClient()
  const unfollow = useActionMutation(unfollowNewsletter, {
    successMessage: 'Unfollowed newsletter',
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['newsletters'] })
    },
  })

  return (
    <View style={[styles.row, !isLast && styles.rowBorder]}>
      <View style={styles.summaryWrap}>
        <ChannelSummary channel={channel} />
      </View>

      <View style={styles.actionsRow}>
        <TouchableOpacity style={styles.messagesBtn} onPress={onOpen} activeOpacity={0.8}>
          <Text style={styles.messagesBtnText}>💬 Messages</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.unfollowBtn, unfollow.isPending && styles.btnDisabled]}
          disabled={unfollow.isPending}
          onPress={() => unfollow.mutate(channel.id)}
          activeOpacity={0.8}
        >
          {unfollow.isPending ? <ActivityIndicator size="small" color="#f15c6d" /> : null}
          <Text style={styles.unfollowBtnText}>Unfollow</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
  },
  skeletonBox: {
    height: 96,
    borderRadius: 12,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    opacity: 0.65,
  },
  errorText: {
    fontSize: 13,
    color: '#f15c6d',
  },
  mutedText: {
    fontSize: 13,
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
    flexWrap: 'wrap',
    gap: 12,
    paddingVertical: 12,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  summaryWrap: {
    flex: 1,
    minWidth: 180,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  messagesBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.35)',
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  messagesBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#25d366',
  },
  unfollowBtn: {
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
  unfollowBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#f15c6d',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})
