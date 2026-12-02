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
import { stickerRequest, sendSticker, type SendStickerPayload } from '../../api/send'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useRecipientJid } from '../../stores/recipient'
import { ScheduleFields } from './schedule-fields'
import { useScheduleDraft } from './use-schedule-draft'

export type PickedStickerFile = NonNullable<SendStickerPayload['file']>

export interface StickerFileOrUrl {
  url: string
  file?: PickedStickerFile
}

export function SendStickerForm({
  onPickSticker,
  onInspectRequest,
}: {
  onPickSticker?: () => Promise<PickedStickerFile | undefined> | PickedStickerFile | undefined
  onInspectRequest?: (request: ReturnType<typeof stickerRequest>) => void
}) {
  const jid = useRecipientJid()
  const [source, setSource] = useState<StickerFileOrUrl>({ url: '' })
  const [replyId, setReplyId] = useState('')
  const { draft, patch, reset: resetSchedule } = useScheduleDraft()

  const mutation = useActionMutation(sendSticker, {
    successMessage: (r) => (r.schedule_id ? r.status : 'Sticker sent'),
    onSuccess: () => {
      setSource({ url: '' })
      setReplyId('')
      resetSchedule()
    },
  })

  const payload = {
    phone: jid,
    file: source.file,
    fileUrl: source.url.trim() || undefined,
    reply_message_id: replyId.trim() || undefined,
    ...draft,
  }

  const request = stickerRequest(payload)
  const isDisabled = !jid

  const handlePickSticker = async () => {
    if (!onPickSticker) return
    const picked = await onPickSticker()
    if (picked) {
      setSource((prev) => ({ ...prev, file: picked }))
    }
  }

  const fileLabel = source.file
    ? typeof source.file === 'object' && 'name' in source.file && typeof source.file.name === 'string'
      ? source.file.name
      : typeof source.file === 'object' && 'uri' in source.file && typeof source.file.uri === 'string'
        ? source.file.uri
        : 'Selected sticker'
    : undefined

  const onSubmit = () => {
    if (mutation.isPending || isDisabled) return
    mutation.mutate(payload)
  }

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>Sticker</Text>

        <View style={styles.pickerRow}>
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              (!onPickSticker || mutation.isPending) && styles.btnDisabled,
            ]}
            disabled={!onPickSticker || mutation.isPending}
            onPress={() => void handlePickSticker()}
            activeOpacity={0.8}
          >
            <Text style={styles.secondaryBtnText}>Choose sticker</Text>
          </TouchableOpacity>

          {source.file ? (
            <TouchableOpacity
              style={styles.clearBtn}
              disabled={mutation.isPending}
              onPress={() => setSource((prev) => ({ ...prev, file: undefined }))}
              activeOpacity={0.8}
            >
              <Text style={styles.clearBtnText}>Remove sticker</Text>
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
          placeholder="Or enter sticker URL (https://...)"
          placeholderTextColor="#8696a0"
          value={source.url}
          onChangeText={(text) => setSource((prev) => ({ ...prev, url: text }))}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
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

      <ScheduleFields draft={draft} patch={patch} />

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.submitBtn, (mutation.isPending || isDisabled) && styles.btnDisabled]}
          disabled={mutation.isPending || isDisabled}
          onPress={onSubmit}
          activeOpacity={0.8}
        >
          {mutation.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
          <Text style={styles.submitBtnText}>Send sticker</Text>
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
