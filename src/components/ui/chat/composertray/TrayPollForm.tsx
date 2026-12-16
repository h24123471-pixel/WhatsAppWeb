import { useState } from 'react'
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { X } from 'lucide-react-native'
import { sendPoll } from '../../../../api/send'
import { ScheduleFields } from '../../../../features/send/schedule-fields'
import { useScheduleDraft } from '../../../../features/send/use-schedule-draft'
import { useActionMutation } from '../../../../hooks/use-action-mutation'

export function TrayPollForm({
  phone,
  onDone,
}: {
  phone: string
  onDone: () => void
}) {
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState<string[]>(['', ''])
  const [maxAnswerText, setMaxAnswerText] = useState('1')
  const { draft, patch, reset } = useScheduleDraft()

  const mutation = useActionMutation(sendPoll, {
    successMessage: (r) => (r.schedule_id ? r.status : 'Poll sent'),
    onSuccess: () => {
      setQuestion('')
      setOptions(['', ''])
      setMaxAnswerText('1')
      reset()
      onDone()
    },
  })

  const setOption = (idx: number, val: string) =>
    setOptions((prev) => prev.map((item, i) => (i === idx ? val : item)))

  const cleanOptions = options.map((o) => o.trim()).filter(Boolean)
  const canSubmit =
    Boolean(phone) &&
    Boolean(question.trim()) &&
    cleanOptions.length >= 2 &&
    !mutation.isPending

  const onSubmit = () => {
    if (!canSubmit) return
    const parsedMax = Math.max(1, Number.parseInt(maxAnswerText, 10) || 1)
    mutation.mutate({
      phone,
      question: question.trim(),
      options: cleanOptions,
      max_answer: parsedMax,
      ...draft,
    })
  }

  return (
    <View style={styles.formStack}>
      <View style={styles.formHeader}>
        <Text style={styles.formTitle}>Poll</Text>
        <TouchableOpacity style={styles.backBtn} onPress={onDone} activeOpacity={0.75}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Question</Text>
        <TextInput
          style={styles.input}
          value={question}
          onChangeText={setQuestion}
          placeholder="Ask a question..."
          placeholderTextColor="#8696a0"
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Options</Text>
        {options.map((opt, idx) => (
          <View key={idx} style={styles.optionRow}>
            <TextInput
              style={[styles.input, styles.optionInput]}
              value={opt}
              onChangeText={(val) => setOption(idx, val)}
              placeholder={`Option ${idx + 1}`}
              placeholderTextColor="#8696a0"
            />
            <TouchableOpacity
              style={[styles.removeOptionBtn, options.length <= 2 && styles.disabledBtn]}
              disabled={options.length <= 2}
              onPress={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
              activeOpacity={0.75}
            >
              <X size={14} color="#e9edef" strokeWidth={2} />
            </TouchableOpacity>
          </View>
        ))}

        <TouchableOpacity
          style={styles.addOptionBtn}
          onPress={() => setOptions((prev) => [...prev, ''])}
          activeOpacity={0.75}
        >
          <Text style={styles.addOptionText}>+ Add option</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Max answers</Text>
        <TextInput
          style={styles.input}
          value={maxAnswerText}
          onChangeText={setMaxAnswerText}
          keyboardType="number-pad"
          placeholder="1"
          placeholderTextColor="#8696a0"
        />
      </View>

      <ScheduleFields draft={draft} patch={patch} />

      <TouchableOpacity
        style={[styles.primaryBtn, !canSubmit && styles.primaryBtnDisabled]}
        disabled={!canSubmit}
        onPress={onSubmit}
        activeOpacity={0.8}
      >
        {mutation.isPending ? (
          <ActivityIndicator size="small" color="#0b141a" />
        ) : (
          <Text style={styles.primaryBtnText}>
            {mutation.isPending ? 'Sending...' : 'Send poll'}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  formStack: {
    gap: 10,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingBottom: 8,
  },
  formTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#25d366',
    textTransform: 'capitalize',
  },
  backBtn: {
    borderRadius: 999,
    backgroundColor: '#202c33',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  backBtnText: {
    fontSize: 12,
    color: '#e9edef',
  },
  fieldGroup: {
    gap: 5,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    color: '#d1d7db',
  },
  input: {
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#0b141a',
    color: '#e9edef',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  optionInput: {
    flex: 1,
  },
  removeOptionBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.4,
  },
  addOptionBtn: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  addOptionText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#e9edef',
  },
  primaryBtn: {
    height: 40,
    borderRadius: 8,
    backgroundColor: '#25d366',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  primaryBtnDisabled: {
    opacity: 0.45,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
})
