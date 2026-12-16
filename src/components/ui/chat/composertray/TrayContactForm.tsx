import { useState } from 'react'
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { sendContact } from '../../../../api/send'
import { ScheduleFields } from '../../../../features/send/schedule-fields'
import { useScheduleDraft } from '../../../../features/send/use-schedule-draft'
import { useActionMutation } from '../../../../hooks/use-action-mutation'

export function TrayContactForm({
  phone,
  onDone,
}: {
  phone: string
  onDone: () => void
}) {
  const [contactName, setContactName] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const { draft, patch, reset } = useScheduleDraft()

  const mutation = useActionMutation(sendContact, {
    successMessage: (r) => (r.schedule_id ? r.status : 'Contact sent'),
    onSuccess: () => {
      setContactName('')
      setContactPhone('')
      reset()
      onDone()
    },
  })

  const canSubmit =
    Boolean(phone) &&
    Boolean(contactName.trim()) &&
    Boolean(contactPhone.trim()) &&
    !mutation.isPending

  const onSubmit = () => {
    if (!canSubmit) return
    mutation.mutate({
      phone,
      contact_name: contactName.trim(),
      contact_phone: contactPhone.trim(),
      ...draft,
    })
  }

  return (
    <View style={styles.formStack}>
      <View style={styles.formHeader}>
        <Text style={styles.formTitle}>Contact</Text>
        <TouchableOpacity style={styles.backBtn} onPress={onDone} activeOpacity={0.75}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Contact name</Text>
        <TextInput
          style={styles.input}
          value={contactName}
          onChangeText={setContactName}
          placeholder="Full name"
          placeholderTextColor="#8696a0"
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Contact phone</Text>
        <TextInput
          style={styles.input}
          value={contactPhone}
          onChangeText={setContactPhone}
          placeholder="2557..."
          placeholderTextColor="#8696a0"
          keyboardType="phone-pad"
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
            {mutation.isPending ? 'Sending...' : 'Send contact'}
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
