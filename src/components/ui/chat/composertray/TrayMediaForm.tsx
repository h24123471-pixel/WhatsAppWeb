import { useState } from 'react'
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { sendFile, sendImage } from '../../../../api/send'
import { ScheduleFields } from '../../../../features/send/schedule-fields'
import { useScheduleDraft } from '../../../../features/send/use-schedule-draft'
import { useActionMutation } from '../../../../hooks/use-action-mutation'

export function TrayMediaForm({
  mode,
  phone,
  onDone,
}: {
  mode: 'document' | 'camera' | 'gallery'
  phone: string
  onDone: () => void
}) {
  const [filePathOrUri, setFilePathOrUri] = useState('')
  const [fileUrl, setFileUrl] = useState('')
  const [caption, setCaption] = useState('')
  const { draft, patch, reset } = useScheduleDraft()

  const isFile = mode === 'document'
  const mutation = useActionMutation(isFile ? sendFile : sendImage, {
    successMessage: (r) =>
      r.schedule_id ? r.status : isFile ? 'Document sent' : 'Image sent',
    onSuccess: () => {
      setFilePathOrUri('')
      setFileUrl('')
      setCaption('')
      reset()
      onDone()
    },
  })

  const trimmedUri = filePathOrUri.trim()
  const trimmedUrl = fileUrl.trim()
  const canSubmit = Boolean(phone) && Boolean(trimmedUri || trimmedUrl) && !mutation.isPending

  const onSubmit = () => {
    if (!canSubmit) return
    mutation.mutate({
      phone,
      filePath: trimmedUri || undefined,
      fileUrl: trimmedUrl || undefined,
      caption: caption.trim() || undefined,
      ...draft,
    } as Parameters<typeof sendFile>[0])
  }

  return (
    <View style={styles.formStack}>
      <View style={styles.formHeader}>
        <Text style={styles.formTitle}>{mode}</Text>
        <TouchableOpacity style={styles.backBtn} onPress={onDone} activeOpacity={0.75}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>
          {isFile ? 'Local file path / URI' : 'Local image path / URI'}
        </Text>
        <TextInput
          style={styles.input}
          value={filePathOrUri}
          onChangeText={setFilePathOrUri}
          placeholder={isFile ? 'file:///... or /storage/...' : 'file:///.../photo.jpg'}
          placeholderTextColor="#8696a0"
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Or URL</Text>
        <TextInput
          style={styles.input}
          value={fileUrl}
          onChangeText={setFileUrl}
          placeholder="https://..."
          placeholderTextColor="#8696a0"
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Caption</Text>
        <TextInput
          style={styles.input}
          value={caption}
          onChangeText={setCaption}
          placeholder="Optional caption..."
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
            {mutation.isPending ? 'Sending...' : `Send ${mode}`}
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
