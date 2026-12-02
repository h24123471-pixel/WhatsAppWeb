import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import {
  approveParticipantRequests,
  listParticipantRequests,
  rejectParticipantRequests,
} from '../../api/group'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { formatDate } from '../../lib/format'

/** Strip the @server suffix from a JID for compact display. */
function shortId(jid: string): string {
  return jid.split('@')[0]
}

export function ParticipantRequests({ groupJid }: { groupJid: string }) {
  const load = useActionMutation(listParticipantRequests, {
    successMessage: 'Loaded requests',
  })

  const decide = useActionMutation(
    ({ action, jid }: { action: 'approve' | 'reject'; jid: string }) =>
      (action === 'approve' ? approveParticipantRequests : rejectParticipantRequests)({
        group_id: groupJid,
        participants: [jid],
      }),
    {
      successMessage: 'Request handled',
      onSuccess: () => load.mutate({ group_id: groupJid }),
    },
  )

  const onLoad = () => {
    if (load.isPending) return
    load.mutate({ group_id: groupJid })
  }

  const requests = load.data
  const pendingJid = decide.isPending ? decide.variables?.jid : undefined

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.loadBtn, load.isPending && styles.btnDisabled]}
        disabled={load.isPending}
        onPress={onLoad}
        activeOpacity={0.8}
      >
        {load.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
        <Text style={styles.loadBtnText}>Load requests</Text>
      </TouchableOpacity>

      {requests && requests.length === 0 ? (
        <Text style={styles.emptyText}>No pending requests.</Text>
      ) : null}

      {requests && requests.length > 0 ? (
        <View style={styles.listStack}>
          {requests.map((request) => {
            const isRowPending = pendingJid === request.jid
            return (
              <View key={request.jid} style={styles.requestCard}>
                <View style={styles.metaBlock}>
                  <Text style={styles.nameText} numberOfLines={1} ellipsizeMode="tail">
                    {request.display_name || request.phone_number || shortId(request.jid)}
                  </Text>
                  <Text style={styles.subText} numberOfLines={1} ellipsizeMode="tail">
                    {shortId(request.jid)} · {formatDate(request.requested_at)}
                  </Text>
                </View>

                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    style={[styles.approveBtn, decide.isPending && styles.btnDisabled]}
                    disabled={decide.isPending}
                    onPress={() => decide.mutate({ action: 'approve', jid: request.jid })}
                    activeOpacity={0.8}
                  >
                    {isRowPending ? (
                      <ActivityIndicator size="small" color="#25d366" />
                    ) : (
                      <Text style={styles.approveText}>✓ Approve</Text>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.rejectBtn, decide.isPending && styles.btnDisabled]}
                    disabled={decide.isPending}
                    onPress={() => decide.mutate({ action: 'reject', jid: request.jid })}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.rejectText}>✕ Reject</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )
          })}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 14,
  },
  loadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    borderRadius: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  loadBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
  emptyText: {
    fontSize: 13,
    color: '#8696a0',
  },
  listStack: {
    flexDirection: 'column',
    gap: 8,
  },
  requestCard: {
    flexDirection: 'column',
    gap: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 12,
  },
  metaBlock: {
    gap: 2,
  },
  nameText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e9edef',
  },
  subText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#8696a0',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  approveBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.35)',
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  approveText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#25d366',
  },
  rejectBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(241, 92, 109, 0.4)',
    backgroundColor: 'rgba(241, 92, 109, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#f15c6d',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})
