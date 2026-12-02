import { useState } from 'react'
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { rejectCall } from '../../api/call'
import { useActionMutation } from '../../hooks/use-action-mutation'

export function CallRejectForm() {
  const [callerJid, setCallerJid] = useState('')
  const [callId, setCallId] = useState('')
  const mutation = useActionMutation(rejectCall, { successMessage: 'Call rejected' })

  const trimmedCallerJid = callerJid.trim()
  const trimmedCallId = callId.trim()
  const isDisabled = mutation.isPending || !trimmedCallerJid || !trimmedCallId

  const onSubmit = () => {
    if (isDisabled) return
    mutation.mutate({ caller_jid: trimmedCallerJid, call_id: trimmedCallId })
  }

  return (
    <View style={styles.container}>
      <Text style={styles.hint}>
        Reject an incoming call using the caller JID and call ID from the call webhook event.
      </Text>

      <View style={styles.field}>
        <Text style={styles.label}>Caller JID</Text>
        <TextInput
          style={styles.input}
          placeholder="628xxxxxxxxxx@s.whatsapp.net"
          placeholderTextColor="#8696a0"
          value={callerJid}
          onChangeText={setCallerJid}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Call ID</Text>
        <TextInput
          style={styles.input}
          placeholder="Call ID from the webhook event"
          placeholderTextColor="#8696a0"
          value={callId}
          onChangeText={setCallId}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={onSubmit}
        />
      </View>

      <TouchableOpacity
        style={[styles.button, isDisabled && styles.buttonDisabled]}
        onPress={onSubmit}
        disabled={isDisabled}
        activeOpacity={0.8}
      >
        {mutation.isPending && <ActivityIndicator size="small" color="#0b141a" />}
        <Text style={styles.buttonText}>Reject call</Text>
      </TouchableOpacity>

      {mutation.data ? (
        <View style={styles.resultBox}>
          <Text style={styles.resultText}>{JSON.stringify(mutation.data, null, 2)}</Text>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 16,
  },
  hint: {
    fontSize: 13,
    color: '#8696a0',
  },
  field: {
    flexDirection: 'column',
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#e9edef',
  },
  input: {
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    color: '#e9edef',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: '#25d366',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
  resultBox: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 12,
  },
  resultText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#e9edef',
  },
})
