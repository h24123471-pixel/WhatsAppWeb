import { useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { leaveGroup, listMyGroups, type MyGroup } from '../../api/group'
import { useSelectedDevice } from '../../hooks/use-device-guard'
import { toApiError } from '../../lib/api-error'
import { formatDate } from '../../lib/format'
import { usePrivateQuery } from '../../lib/private-query'

export type FeedbackHandler = (message: string, variant: 'success' | 'error') => void

/** Strip the @server suffix from a JID for compact display. */
function shortId(jid: string): string {
  return jid.split('@')[0]
}

export function GroupDirectory({
  onSelect,
  onFeedback,
}: {
  onSelect: (group: MyGroup) => void
  onFeedback?: FeedbackHandler
}) {
  const deviceId = useSelectedDevice()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [leaveTarget, setLeaveTarget] = useState<MyGroup | null>(null)

  const {
    data: groups,
    isLoading,
    isFetching,
    error,
    refetch,
  } = usePrivateQuery({
    queryKey: ['groups', deviceId],
    queryFn: listMyGroups,
    enabled: Boolean(deviceId),
  })

  const leave = useMutation({
    mutationFn: leaveGroup,
    onSuccess: () => {
      onFeedback?.(`Left ${leaveTarget?.Name || 'group'}`, 'success')
      setLeaveTarget(null)
      void queryClient.invalidateQueries({ queryKey: ['groups'] })
    },
    onError: (mutationError) => onFeedback?.(toApiError(mutationError).message, 'error'),
  })

  const filtered = useMemo(() => {
    if (!groups) return []
    const term = search.trim().toLowerCase()
    if (!term) return groups
    return groups.filter(
      (group) => group.Name.toLowerCase().includes(term) || group.JID.toLowerCase().includes(term),
    )
  }, [groups, search])

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search groups by name or ID"
          placeholderTextColor="#8696a0"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity
          style={[styles.refreshBtn, isFetching && styles.btnDisabled]}
          onPress={() => void refetch()}
          disabled={isFetching}
          activeOpacity={0.8}
        >
          {isFetching ? (
            <ActivityIndicator size="small" color="#25d366" />
          ) : (
            <Text style={styles.refreshText}>↻ Refresh</Text>
          )}
        </TouchableOpacity>
      </View>

      {error ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>
            Failed to load groups: {toApiError(error).message}
          </Text>
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.skeletonList}>
          <View style={styles.skeletonCard} />
          <View style={styles.skeletonCard} />
        </View>
      ) : null}

      {groups && groups.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>No groups yet</Text>
          <Text style={styles.emptyHint}>Create a group or join one with an invite link.</Text>
        </View>
      ) : null}

      {groups && groups.length > 0 && filtered.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>No matches</Text>
          <Text style={styles.emptyHint}>Nothing matches &ldquo;{search}&rdquo;.</Text>
        </View>
      ) : null}

      {filtered.length > 0 ? (
        <View style={styles.listStack}>
          {filtered.map((group) => {
            const participantsCount = group.Participants?.length ?? group.ParticipantCount ?? 0
            return (
              <View key={group.JID} style={styles.groupCard}>
                <TouchableOpacity
                  style={styles.groupMain}
                  onPress={() => onSelect(group)}
                  activeOpacity={0.75}
                >
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {(group.Name || '#').slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.groupMeta}>
                    <Text style={styles.groupName} numberOfLines={1} ellipsizeMode="tail">
                      {group.Name || shortId(group.JID)}
                    </Text>
                    <Text style={styles.jidText} selectable numberOfLines={1} ellipsizeMode="tail">
                      {shortId(group.JID)}
                    </Text>
                    <Text style={styles.subText} numberOfLines={1} ellipsizeMode="tail">
                      {participantsCount} participants · {formatDate(group.GroupCreated)}
                    </Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.trailingActions}>
                  <TouchableOpacity
                    style={styles.leaveIconBtn}
                    accessibilityLabel={`Leave ${group.Name || 'group'}`}
                    onPress={() => setLeaveTarget(group)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.leaveIconText}>⎋</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.chevronBtn}
                    onPress={() => onSelect(group)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.chevronText}>›</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )
          })}
        </View>
      ) : null}

      <Modal
        visible={Boolean(leaveTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setLeaveTarget(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setLeaveTarget(null)}>
          <Pressable style={styles.confirmCard} onPress={() => {}}>
            <Text style={styles.confirmTitle}>Leave {leaveTarget?.Name || 'this group'}?</Text>
            <Text style={styles.confirmDescription}>
              You will be removed from the group. To rejoin you will need a new invite.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                disabled={leave.isPending}
                onPress={() => setLeaveTarget(null)}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmLeaveBtn, leave.isPending && styles.btnDisabled]}
                disabled={leave.isPending}
                onPress={() => {
                  if (leaveTarget) leave.mutate({ group_id: leaveTarget.JID })
                }}
                activeOpacity={0.8}
              >
                {leave.isPending ? (
                  <ActivityIndicator size="small" color="#0b141a" />
                ) : (
                  <Text style={styles.confirmLeaveBtnText}>Leave</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 14,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    color: '#e9edef',
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  refreshBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  errorCard: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(241, 92, 109, 0.5)',
    backgroundColor: 'rgba(241, 92, 109, 0.1)',
    padding: 14,
  },
  errorText: {
    fontSize: 13,
    color: '#f15c6d',
  },
  skeletonList: {
    flexDirection: 'column',
    gap: 10,
  },
  skeletonCard: {
    height: 84,
    borderRadius: 12,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    opacity: 0.65,
  },
  emptyBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 24,
    alignItems: 'center',
    gap: 4,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#e9edef',
  },
  emptyHint: {
    fontSize: 13,
    color: '#8696a0',
    textAlign: 'center',
  },
  listStack: {
    flexDirection: 'column',
    gap: 10,
  },
  groupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingRight: 8,
    overflow: 'hidden',
  },
  groupMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(37, 211, 102, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#25d366',
  },
  groupMeta: {
    flex: 1,
    gap: 2,
  },
  groupName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#e9edef',
  },
  jidText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#8696a0',
  },
  subText: {
    fontSize: 12,
    color: '#8696a0',
  },
  trailingActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  leaveIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaveIconText: {
    fontSize: 16,
    color: '#f15c6d',
  },
  chevronBtn: {
    width: 28,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronText: {
    fontSize: 20,
    color: '#8696a0',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  confirmCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 16,
    gap: 10,
  },
  confirmTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#e9edef',
  },
  confirmDescription: {
    fontSize: 13,
    color: '#8696a0',
    lineHeight: 18,
  },
  confirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  confirmLeaveBtn: {
    borderRadius: 8,
    backgroundColor: '#f15c6d',
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmLeaveBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0b141a',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})
