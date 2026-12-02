import { useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { pollRequest, sendPoll } from '../../api/send'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useRecipientJid } from '../../stores/recipient'
import { ScheduleFields } from './schedule-fields'
import { useScheduleDraft } from './use-schedule-draft'

export function SendPollForm({
  onInspectRequest,
}: {
  onInspectRequest?: (request: ReturnType<typeof pollRequest>) => void
}) {
  const jid = useRecipientJid()
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState<string[]>(['', ''])
  const [maxAnswerInput, setMaxAnswerInput] = useState('1')
  const [validationError, setValidationError] = useState<string | null>(null)
  const { draft, patch, reset: resetSchedule } = useScheduleDraft()

  const parsedMaxAnswer = Math.max(1, parseInt(maxAnswerInput, 10) || 1)

  const mutation = useActionMutation(sendPoll, {
    successMessage: (r) => (r.schedule_id ? r.status : 'Poll sent'),
    onSuccess: () => {
      setQuestion('')
      setOptions(['', ''])
      setMaxAnswerInput('1')
      setValidationError(null)
      resetSchedule()
    },
  })

  const setOption = (index: number, value: string) =>
    setOptions((prev) => prev.map((option, i) => (i === index ? value : option)))
  const addOption = () => setOptions((prev) => [...prev, ''])
  const removeOption = (index: number) => setOptions((prev) => prev.filter((_, i) => i !== index))

  const payload = {
    phone: jid,
    question,
    options: options.map((option) => option.trim()).filter(Boolean),
    max_answer: parsedMaxAnswer,
    ...draft,
  }

  const request = pollRequest(payload)
  const isDisabled = !jid

  const onSubmit = () => {
    if (mutation.isPending || isDisabled) return
    if (!question.trim()) {
      setValidationError('Enter a poll question.')
      return
    }
    setValidationError(null)
    mutation.mutate(payload)
  }

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>Question</Text>
        <TextInput
          style={styles.input}
          placeholder="Ask a question..."
          placeholderTextColor="#8696a0"
          value={question}
          onChangeText={(text) => {
            setQuestion(text)
            if (validationError) setValidationError(null)
          }}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Options</Text>
        {options.map((option, index) => (
          <View key={index} style={styles.optionRow}>
            <TextInput
              style={[styles.input, styles.flexOne]}
              placeholder={`Option ${index + 1}`}
              placeholderTextColor="#8696a0"
              value={option}
              onChangeText={(text) => setOption(index, text)}
            />
            <TouchableOpacity
              style={[styles.iconBtn, options.length <= 2 && styles.btnDisabled]}
              disabled={options.length <= 2}
              onPress={() => removeOption(index)}
              activeOpacity={0.8}
            >
              <Text style={styles.iconBtnText}>✕</Text>
            </TouchableOpacity>
          </View>
        ))}

        <TouchableOpacity style={styles.outlineSmallBtn} onPress={addOption} activeOpacity={0.8}>
          <Text style={styles.outlineSmallBtnText}>+ Add option</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Max answers</Text>
        <TextInput
          style={styles.input}
          placeholder="1"
          placeholderTextColor="#8696a0"
          value={maxAnswerInput}
          onChangeText={(text) => setMaxAnswerInput(text.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
        />
      </View>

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
          <Text style={styles.submitBtnText}>Send poll</Text>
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
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flexOne: {
    flex: 1,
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
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#e9edef',
  },
  outlineSmallBtn: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  outlineSmallBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#25d366',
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
