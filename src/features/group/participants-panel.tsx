import { useState } from 'react'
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
import {
  addParticipants,
  demoteParticipants,
  exportParticipantsCsv,
  listParticipants,
  promoteParticipants,
  removeParticipants,
  type GroupParticipant,
} from '../../api/group'
import { toApiError } from '../../lib/api-error'
import { usePrivateQuery } from '../../lib/private-query'

export type FeedbackHandler = (message: string, variant: 'success' | 'error') => void

/** Split an input into a trimmed list, one entry per comma. */
function parseList(text: string): string[] {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function participantId(participant: GroupParticipant): string {
  return participant.phone_number || participant.jid
}

export function ParticipantsPanel({
  groupJid,
  onFeedback,
  onExportCsv,
}: {
  groupJid: string
  onFeedback?: FeedbackHandler
  onExportCsv?: (csvData: unknown, filename: string) => void | Promise<void>
}) {
  const queryClient = useQueryClient()
  const [newParticipants, setNewParticipants] = useState('')
  const [activeMenuParticipant, setActiveMenuParticipant] = useState<GroupParticipant | null>(null)
  const groupId = groupJid

  const { data, isLoading, error } = usePrivateQuery({
    queryKey: ['group-participants', groupId],
    queryFn: () => listParticipants({ group_id: groupId }),
    enabled: Boolean(groupJid),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['group-participants', groupId] })
    void queryClient.invalidateQueries({ queryKey: ['groups'] })
  }

  const add = useMutation({
    mutationFn: () =>
      addParticipants({ group_id: groupId, participants: parseList(newParticipants) }),
    onSuccess: () => {
      onFeedback?.('Participants added', 'success')
      setNewParticipants('')
      invalidate()
    },
    onError: (mutationError) => onFeedback?.(toApiError(mutationError).message, 'error'),
  })

  const rowAction = useMutation({
    mutationFn: ({
      action,
      participant,
    }: {
      action: 'promote' | 'demote' | 'remove'
      participant: GroupParticipant
    }) => {
      const payload = { group_id: groupId, participants: [participantId(participant)] }
      if (action === 'promote') return promoteParticipants(payload)
      if (action === 'demote') return demoteParticipants(payload)
      return removeParticipants(payload)
    },
    onSuccess: (_result, variables) => {
      setActiveMenuParticipant(null)
      onFeedback?.(
        `${variables.action} applied to ${participantId(variables.participant)}`,
        'success',
      )
      invalidate()
    },
    onError: (mutationError) => onFeedback?.(toApiError(mutationError).message, 'error'),
  })

  const exportCsv = useMutation({
    mutationFn: () => exportParticipantsCsv(groupId),
    onSuccess: async (csvPayload) => {
      const filename = `${groupId.split('@')[0]}-participants.csv`
      if (onExportCsv) {
        await onExportCsv(csvPayload, filename)
        onFeedback?.(`Exported ${filename}`, 'success')
      } else {
        onFeedback?.(`CSV ready (${filename})`, 'success')
      }
    },
    onError: (mutationError) => onFeedback?.(toApiError(mutationError).message, 'error'),
  })

  const participants = data?.participants ?? []
  const canAdd = parseList(newParticipants).length > 0 && !add.isPending

  const onAddSubmit = () => {
    if (!canAdd) return
    add.mutate()
  }

  const runRowAction = (
    action: 'promote' | 'demote' | 'remove',
    participant: GroupParticipant,
  ) => {
    rowAction.mutate({ action, participant })
  }

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <TextInput
          style={styles.input}
          placeholder="628xxxxxxxxxx, comma-separated"
          placeholderTextColor="#8696a0"
          value={newParticipants}
          onChangeText={setNewParticipants}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity
          style={[styles.addBtn, !canAdd && styles.btnDisabled]}
          disabled={!canAdd}
          onPress={onAddSubmit}
          activeOpacity={0.8}
        >
          {add.isPending ? (
            <ActivityIndicator size="small" color="#0b141a" />
          ) : (
            <Text style={styles.addBtnText}>+ Add</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.csvBtn, exportCsv.isPending && styles.btnDisabled]}
          disabled={exportCsv.isPending}
          onPress={() => exportCsv.mutate()}
          activeOpacity={0.8}
        >
          {exportCsv.isPending ? (
            <ActivityIndicator size="small" color="#e9edef" />
          ) : (
            <Text style={styles.csvBtnText}>CSV</Text>
          )}
        </TouchableOpacity>
      </View>

      {error ? (
        <Text style={styles.errorText}>
          Failed to load participants: {toApiError(error).message}
        </Text>
      ) : null}

      {isLoading ? (
        <View style={styles.skeletonList}>
          <View style={styles.skeletonRow} />
          <View style={styles.skeletonRow} />
          <View style={styles.skeletonRow} />
        </View>
      ) : null}

      {!isLoading && !error ? (
        <View style={styles.listCard}>
          {participants.map((participant, index) => {
            const isLast = index === participants.length - 1
            return (
              <View key={participant.jid} style={[styles.row, !isLast && styles.rowBorder]}>
                <View style={styles.metaBlock}>
                  <Text style={styles.nameText} numberOfLines={1} ellipsizeMode="tail">
                    {participant.display_name || participant.phone_number || participant.jid}
                  </Text>
                  <Text style={styles.jidText} selectable numberOfLines={1} ellipsizeMode="tail">
                    {participant.jid}
                  </Text>
                </View>

                {participant.is_super_admin ? (
                  <View style={[styles.badge, styles.badgePrimary]}>
                    <Text style={styles.badgePrimaryText}>Super admin</Text>
                  </View>
                ) : null}

                {participant.is_admin && !participant.is_super_admin ? (
                  <View style={[styles.badge, styles.badgeSecondary]}>
                    <Text style={styles.badgeSecondaryText}>Admin</Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  style={[styles.moreBtn, rowAction.isPending && styles.btnDisabled]}
                  accessibilityLabel={`Actions for ${participantId(participant)}`}
                  disabled={rowAction.isPending}
                  onPress={() => setActiveMenuParticipant(participant)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.moreBtnText}>⋮</Text>
                </TouchableOpacity>
              </View>
            )
          })}

          {participants.length === 0 ? (
            <Text style={styles.emptyText}>No participants returned for this group.</Text>
          ) : null}
        </View>
      ) : null}

      <Modal
        visible={Boolean(activeMenuParticipant)}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveMenuParticipant(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setActiveMenuParticipant(null)}>
          <Pressable style={styles.menuCard} onPress={() => {}}>
            {activeMenuParticipant ? (
              <>
                <Text style={styles.menuTitle} numberOfLines={1} ellipsizeMode="tail">
                  {activeMenuParticipant.display_name || participantId(activeMenuParticipant)}
                </Text>

                {!activeMenuParticipant.is_admin ? (
                  <TouchableOpacity
                    style={styles.menuItem}
                    disabled={rowAction.isPending}
                    onPress={() => runRowAction('promote', activeMenuParticipant)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.menuText}>Promote to admin</Text>
                  </TouchableOpacity>
                ) : null}

                {activeMenuParticipant.is_admin && !activeMenuParticipant.is_super_admin ? (
                  <TouchableOpacity
                    style={styles.menuItem}
                    disabled={rowAction.isPending}
                    onPress={() => runRowAction('demote', activeMenuParticipant)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.menuText}>Demote</Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  style={styles.menuItem}
                  disabled={rowAction.isPending}
                  onPress={() => runRowAction('remove', activeMenuParticipant)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.menuDangerText}>Remove</Text>
                </TouchableOpacity>
              </>
            ) : null}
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
  input: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    color: '#e9edef',
    fontSize: 13,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0b141a',
  },
  csvBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  csvBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#e9edef',
  },
  errorText: {
    fontSize: 13,
    color: '#f15c6d',
  },
  skeletonList: {
    flexDirection: 'column',
    gap: 8,
  },
  skeletonRow: {
    height: 44,
    borderRadius: 8,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    opacity: 0.65,
  },
  listCard: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  metaBlock: {
    flex: 1,
    gap: 2,
  },
  nameText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#e9edef',
  },
  jidText: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: '#8696a0',
  },
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgePrimary: {
    backgroundColor: 'rgba(37, 211, 102, 0.14)',
    borderColor: 'rgba(37, 211, 102, 0.35)',
  },
  badgePrimaryText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#25d366',
  },
  badgeSecondary: {
    backgroundColor: '#202c33',
    borderColor: '#2a3942',
  },
  badgeSecondaryText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#aebac1',
  },
  moreBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreBtnText: {
    fontSize: 17,
    lineHeight: 20,
    color: '#aebac1',
  },
  emptyText: {
    paddingVertical: 24,
    textAlign: 'center',
    fontSize: 13,
    color: '#8696a0',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  menuCard: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 320,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingVertical: 8,
  },
  menuTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8696a0',
    paddingHorizontal: 14,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  menuItem: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  menuText: {
    fontSize: 14,
    color: '#e9edef',
  },
  menuDangerText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f15c6d',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})
