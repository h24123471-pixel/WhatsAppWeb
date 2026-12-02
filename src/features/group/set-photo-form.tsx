import { useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { setGroupPhoto } from '../../api/group'
import { useActionMutation } from '../../hooks/use-action-mutation'

type SetGroupPhotoPayload = Parameters<typeof setGroupPhoto>[0]

export type PickedGroupPhoto = NonNullable<SetGroupPhotoPayload['photo']>

export function SetPhotoForm({
  groupJid,
  onPickPhoto,
}: {
  groupJid: string
  onPickPhoto?: () => Promise<PickedGroupPhoto | undefined> | PickedGroupPhoto | undefined
}) {
  const [photo, setPhoto] = useState<PickedGroupPhoto | undefined>(undefined)

  const mutation = useActionMutation(setGroupPhoto, { successMessage: 'Group photo updated' })

  const handleChoosePhoto = async () => {
    if (!onPickPhoto) return
    const picked = await onPickPhoto()
    if (picked) setPhoto(picked)
  }

  const onSubmit = () => {
    if (mutation.isPending) return
    mutation.mutate({ group_id: groupJid, photo })
  }

  const photoLabel =
    photo && typeof photo === 'object' && 'name' in photo && typeof photo.name === 'string'
      ? photo.name
      : photo && typeof photo === 'object' && 'uri' in photo && typeof photo.uri === 'string'
        ? photo.uri
        : photo
          ? 'Selected image'
          : undefined

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>Photo (leave empty to remove)</Text>

        <View style={styles.pickerRow}>
          <TouchableOpacity
            style={[styles.secondaryBtn, !onPickPhoto && styles.btnDisabled]}
            disabled={!onPickPhoto || mutation.isPending}
            onPress={() => void handleChoosePhoto()}
            activeOpacity={0.8}
          >
            <Text style={styles.secondaryBtnText}>Choose image</Text>
          </TouchableOpacity>

          {photo ? (
            <TouchableOpacity
              style={styles.clearBtn}
              disabled={mutation.isPending}
              onPress={() => setPhoto(undefined)}
              activeOpacity={0.8}
            >
              <Text style={styles.clearBtnText}>Clear</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {photoLabel ? (
          <Text style={styles.fileHint} numberOfLines={1} ellipsizeMode="middle">
            {photoLabel}
          </Text>
        ) : (
          <Text style={styles.fileHint}>No photo selected (will remove current photo)</Text>
        )}
      </View>

      <TouchableOpacity
        style={[styles.button, mutation.isPending && styles.btnDisabled]}
        onPress={onSubmit}
        disabled={mutation.isPending}
        activeOpacity={0.8}
      >
        {mutation.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
        <Text style={styles.buttonText}>Update photo</Text>
      </TouchableOpacity>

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
  btnDisabled: {
    opacity: 0.45,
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
    maxHeight: 220,
  },
  resultText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#e9edef',
  },
})
