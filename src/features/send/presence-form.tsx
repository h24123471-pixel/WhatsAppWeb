import { useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { presenceRequest, sendPresence } from '../../api/send'
import { useActionMutation } from '../../hooks/use-action-mutation'

const PRESENCE_TYPES = [
  { value: 'available', label: 'Available' },
  { value: 'unavailable', label: 'Unavailable' },
] as const

export function SendPresenceForm({
  onInspectRequest,
}: {
  onInspectRequest?: (request: ReturnType<typeof presenceRequest>) => void
}) {
  const [type, setType] = useState<string>('available')
  const [pickerOpen, setPickerOpen] = useState(false)

  const mutation = useActionMutation(sendPresence, { successMessage: 'Presence updated' })

  const payload = { type }
  const request = presenceRequest(payload)
  const selectedLabel = PRESENCE_TYPES.find((item) => item.value === type)?.label ?? type

  const onSubmit = () => {
    if (mutation.isPending) return
    mutation.mutate(payload)
  }

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>Presence</Text>
        <TouchableOpacity
          style={styles.selectTrigger}
          onPress={() => setPickerOpen(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.selectText} numberOfLines={1} ellipsizeMode="tail">
            {selectedLabel}
          </Text>
          <Text style={styles.chevron}>▾</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.submitBtn, mutation.isPending && styles.btnDisabled]}
          disabled={mutation.isPending}
          onPress={onSubmit}
          activeOpacity={0.8}
        >
          {mutation.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
          <Text style={styles.submitBtnText}>Update presence</Text>
        </TouchableOpacity>

        {onInspectRequest ? (
          <TouchableOpacity
            style={styles.inspectBtn}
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

      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setPickerOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Presence status</Text>
            {PRESENCE_TYPES.map((item) => {
              const active = item.value === type
              return (
                <TouchableOpacity
                  key={item.value}
                  style={[styles.optionRow, active && styles.optionRowActive]}
                  onPress={() => {
                    setType(item.value)
                    setPickerOpen(false)
                  }}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.optionText, active && styles.optionTextActive]}>
                    {item.label}
                  </Text>
                  {active ? <Text style={styles.check}>✓</Text> : null}
                </TouchableOpacity>
              )
            })}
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
  field: {
    flexDirection: 'column',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  selectTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  selectText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#e9edef',
  },
  chevron: {
    fontSize: 12,
    color: '#8696a0',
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
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 320,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingVertical: 8,
  },
  modalTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8696a0',
    paddingHorizontal: 14,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  optionRowActive: {
    backgroundColor: 'rgba(37, 211, 102, 0.1)',
  },
  optionText: {
    fontSize: 14,
    color: '#e9edef',
  },
  optionTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  check: {
    fontSize: 14,
    color: '#25d366',
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})
