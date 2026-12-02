import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { subscribePresence, subscribePresenceRequest } from '../../api/user'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useRecipientJid } from '../../stores/recipient'

export function SubscribePresenceForm({
  onInspectRequest,
}: {
  onInspectRequest?: (request: ReturnType<typeof subscribePresenceRequest>) => void
}) {
  const jid = useRecipientJid()
  const mutation = useActionMutation(subscribePresence, {
    successMessage: 'Subscribed to presence',
  })

  const request = subscribePresenceRequest(jid)
  const isDisabled = !jid

  const onSubmit = () => {
    if (mutation.isPending || isDisabled) return
    mutation.mutate(jid)
  }

  return (
    <View style={styles.container}>
      <Text style={styles.description}>
        Subscribe this device to the contact&apos;s online/offline updates. They arrive as{' '}
        <Text style={styles.inlineCode}>presence</Text> webhooks, and only while this device is
        marked available.
      </Text>

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.submitBtn, (mutation.isPending || isDisabled) && styles.btnDisabled]}
          disabled={mutation.isPending || isDisabled}
          onPress={onSubmit}
          activeOpacity={0.8}
        >
          {mutation.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
          <Text style={styles.submitBtnText}>Subscribe</Text>
        </TouchableOpacity>

        {onInspectRequest ? (
          <TouchableOpacity
            style={[styles.inspectBtn, isDisabled && styles.btnDisabled]}
            disabled={isDisabled}
            onPress={() => onInspectRequest(request)}
            activeOpacity={0.8}
          >
            <Text style={styles.inspectBtnText}>Request</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {mutation.data ? (
        <ScrollView horizontal style={styles.resultBox}>
          <Text style={styles.resultText} selectable>
            {JSON.stringify(mutation.data, null, 2)}
          </Text>
        </ScrollView>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 14,
  },
  description: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#8696a0',
  },
  inlineCode: {
    fontFamily: 'monospace',
    fontSize: 12.5,
    color: '#e9edef',
    backgroundColor: '#202c33',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
  inspectBtn: {
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#2a3942',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  inspectBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  resultBox: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 12,
    maxHeight: 220,
  },
  resultText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#e9edef',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})
