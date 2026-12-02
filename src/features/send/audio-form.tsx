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
import { audioRequest, sendAudio, type SendAudioPayload } from '../../api/send'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useRecipientJid } from '../../stores/recipient'
import { ScheduleFields } from './schedule-fields'
import { useScheduleDraft } from './use-schedule-draft'

export type PickedAudioFile = NonNullable<SendAudioPayload['file']>

export interface AudioFileOrUrl {
  url: string
  file?: PickedAudioFile
}

export function SendAudioForm({
  onPickAudio,
  onInspectRequest,
}: {
  onPickAudio?: () => Promise<PickedAudioFile | undefined> | PickedAudioFile | undefined
  onInspectRequest?: (request: ReturnType<typeof audioRequest>) => void
}) {
  const jid = useRecipientJid()
  const [source, setSource] = useState<AudioFileOrUrl>({ url: '' })
  const [ptt, setPtt] = useState(false)
  const { draft, patch, reset: resetSchedule } = useScheduleDraft()

  const mutation = useActionMutation(sendAudio, {
    successMessage: (r) => (r.schedule_id ? r.status : 'Audio sent'),
    onSuccess: () => {
      setSource({ url: '' })
      setPtt(false)
      resetSchedule()
    },
  })

  const payload = {
    phone: jid,
    file: source.file,
    fileUrl: source.url.trim() || undefined,
    ptt,
    ...draft,
  }

  const request = audioRequest(payload)
  const isDisabled = !jid

  const handlePickFile = async () => {
    if (!onPickAudio) return
    const picked = await onPickAudio()
    if (picked) {
      setSource((prev) => ({ ...prev, file: picked }))
    }
  }

  const fileLabel = source.file
    ? typeof source.file === 'object' && 'name' in source.file && typeof source.file.name === 'string'
      ? source.file.name
      : typeof source.file === 'object' && 'uri' in source.file && typeof source.file.uri === 'string'
        ? source.file.uri
        : 'Selected audio file'
    : undefined

  const onSubmit = () => {
    if (mutation.isPending || isDisabled) return
    mutation.mutate(payload)
  }

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>Audio</Text>

        <View style={styles.pickerRow}>
          <TouchableOpacity
            style={[styles.secondaryBtn, (!onPickAudio || mutation.isPending) && styles.btnDisabled]}
            disabled={!onPickAudio || mutation.isPending}
            onPress={() => void handlePickFile()}
            activeOpacity={0.8}
          >
            <Text style={styles.secondaryBtnText}>Choose audio file</Text>
          </TouchableOpacity>

          {source.file ? (
            <TouchableOpacity
              style={styles.clearBtn}
              disabled={mutation.isPending}
              onPress={() => setSource((prev) => ({ ...prev, file: undefined }))}
              activeOpacity={0.8}
            >
              <Text style={styles.clearBtnText}>Remove file</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {fileLabel ? (
          <Text style={styles.fileHint} numberOfLines={1} ellipsizeMode="middle">
            {fileLabel}
          </Text>
        ) : null}

        <TextInput
          style={styles.input}
          placeholder="Or enter audio URL (https://...)"
          placeholderTextColor="#8696a0"
          value={source.url}
          onChangeText={(text) => setSource((prev) => ({ ...prev, url: text }))}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
      </View>

      <View style={styles.switchRow}>
        <Switch
          value={ptt}
          onValueChange={setPtt}
          trackColor={{ false: '#2a3942', true: '#128c7e' }}
          thumbColor={ptt ? '#25d366' : '#8696a0'}
        />
        <Text style={styles.switchLabel}>Send as voice note (PTT)</Text>
      </View>

      <ScheduleFields draft={draft} patch={patch} />

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.submitBtn, (mutation.isPending || isDisabled) && styles.btnDisabled]}
          disabled={mutation.isPending || isDisabled}
          onPress={onSubmit}
          activeOpacity={0.8}
        >
          {mutation.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
          <Text style={styles.submitBtnText}>Send audio</Text>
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
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  secondaryBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  clearBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(241, 92, 109, 0.4)',
    backgroundColor: 'rgba(241, 92, 109, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  clearBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#f15c6d',
  },
  fileHint: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#8696a0',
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
