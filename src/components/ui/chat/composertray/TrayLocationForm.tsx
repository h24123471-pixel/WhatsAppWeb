import { useState } from 'react'
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { sendLocation } from '../../../../api/send'
import { ScheduleFields } from '../../../../features/send/schedule-fields'
import { useScheduleDraft } from '../../../../features/send/use-schedule-draft'
import { useActionMutation } from '../../../../hooks/use-action-mutation'

export function TrayLocationForm({
  phone,
  onDone,
}: {
  phone: string
  onDone: () => void
}) {
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const { draft, patch, reset } = useScheduleDraft()

  const mutation = useActionMutation(sendLocation, {
    successMessage: (r) => (r.schedule_id ? r.status : 'Location sent'),
    onSuccess: () => {
      setLatitude('')
      setLongitude('')
      reset()
      onDone()
    },
  })

  const canSubmit =
    Boolean(phone) &&
    Boolean(latitude.trim()) &&
    Boolean(longitude.trim()) &&
    !mutation.isPending

  const onSubmit = () => {
    if (!canSubmit) return
    mutation.mutate({
      phone,
      latitude: latitude.trim(),
      longitude: longitude.trim(),
      ...draft,
    })
  }

  return (
    <View style={styles.formStack}>
      <View style={styles.formHeader}>
        <Text style={styles.formTitle}>Location</Text>
        <TouchableOpacity style={styles.backBtn} onPress={onDone} activeOpacity={0.75}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.twoColRow}>
        <View style={[styles.fieldGroup, styles.halfCol]}>
          <Text style={styles.label}>Latitude</Text>
          <TextInput
            style={styles.input}
            value={latitude}
            onChangeText={setLatitude}
            placeholder="-6.7924"
            placeholderTextColor="#8696a0"
            keyboardType="decimal-pad"
          />
        </View>
        <View style={[styles.fieldGroup, styles.halfCol]}>
          <Text style={styles.label}>Longitude</Text>
          <TextInput
            style={styles.input}
            value={longitude}
            onChangeText={setLongitude}
            placeholder="39.2083"
            placeholderTextColor="#8696a0"
            keyboardType="decimal-pad"
          />
        </View>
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
            {mutation.isPending ? 'Sending...' : 'Send location'}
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
  twoColRow: {
    flexDirection: 'row',
    gap: 8,
  },
  halfCol: {
    flex: 1,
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
