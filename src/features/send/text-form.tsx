import { useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { sendText, textRequest } from '../../api/send'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useRecipientJid } from '../../stores/recipient'
import { ScheduleFields } from './schedule-fields'
import { useAllowReshare } from './use-allow-reshare'
import { useScheduleDraft } from './use-schedule-draft'

export function SendTextForm({
  onInspectRequest,
}: {
  onInspectRequest?: (request: ReturnType<typeof textRequest>) => void
}) {
  const jid = useRecipientJid()
  const [message, setMessage] = useState('')
  const [replyId, setReplyId] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)
  const { statusRecipient, allowReshare, setAllowReshare } = useAllowReshare()
  const { draft, patch, reset: resetSchedule } = useScheduleDraft()

  const mutation = useActionMutation(sendText, {
    successMessage: (r) => (r.schedule_id ? r.status : 'Message sent'),
    onSuccess: () => {
      setMessage('')
      setReplyId('')
      setAllowReshare(false)
      setValidationError(null)
      resetSchedule()
    },
  })

  const payload = {
    phone: jid,
    message,
    reply_message_id: replyId.trim() || undefined,
    allow_reshare: allowReshare || undefined,
    ...draft,
  }

  const request = textRequest(payload)
  const isDisabled = !jid

  const onSubmit = () => {
    if (mutation.isPending || isDisabled) return
    if (!message.trim()) {
      setValidationError('Enter a message.')
      return
    }
    setValidationError(null)
    mutation.mutate(payload)
  }

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>Message</Text>
        <TextInput
          style={[styles.input, styles.multilineInput]}
          placeholder="Type a message..."
          placeholderTextColor="#8696a0"
          multiline
          numberOfLines={4}
          value={message}
          onChangeText={(text) => {
            setMessage(text)
            if (validationError) setValidationError(null)
          }}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Reply to message ID (optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="Message ID..."
          placeholderTextColor="#8696a0"
          value={replyId}
          onChangeText={setReplyId}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      {statusRecipient ? (
        <View style={styles.switchRow}>
          <Switch
            value={allowReshare}
            onValueChange={setAllowReshare}
            trackColor={{ false: '#2a3942', true: '#128c7e' }}
            thumbColor={allowReshare ? '#25d366' : '#8696a0'}
          />
          <Text style={styles.switchLabel}>Allow resharing</Text>
        </View>
      ) : null}

      {validationError ? <Text style={styles.errorText}>{validationError}</Text> : null}

      <ScheduleFields draft={draft} patch={patch} />

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.submitBtn, (mutation.isPending || isDisabled) && styles.btnDisabled]}
          disabled={mutation.isPending || isDisabled}
          onPress={onSubmit}
          activeOpacity={0.8}
        >
          {mutation.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
          <Text style={styles.submitBtnText}>Send message</Text>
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
  field: {
    flexDirection: 'column',
    gap: 6,
  },
  label: {
    fontSize: 13,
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
  multilineInput: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  switchLabel: {
    flex: 1,
    fontSize: 13,
    color: '#e9edef',
  },
  errorText: {
    fontSize: 12.5,
    color: '#f15c6d',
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
