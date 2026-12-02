import { useState } from 'react'
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { changeAvatar, type AvatarUploadInput } from '../../api/user'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useSelectedDevice } from '../../hooks/use-device-guard'

export function ChangeAvatarForm() {
  const [imageUri, setImageUri] = useState('')
  const queryClient = useQueryClient()
  const deviceId = useSelectedDevice()

  const mutation = useActionMutation(changeAvatar, {
    successMessage: 'Avatar updated',
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['device-avatar', deviceId] })
    },
  })

  const trimmedUri = imageUri.trim()

  const onSubmit = () => {
    if (!trimmedUri || mutation.isPending) return
    const filePayload: AvatarUploadInput = {
      uri: trimmedUri,
      name: 'avatar.jpg',
      type: 'image/jpeg',
    }
    mutation.mutate(filePayload)
  }

  const isDisabled = mutation.isPending || !trimmedUri

  return (
    <View style={styles.container}>
      <Text style={styles.hint}>
        Upload a square image (1:1) at least 400×400 to avoid cropping.
      </Text>

      <View style={styles.field}>
        <Text style={styles.label}>Avatar image URI</Text>
        <TextInput
          style={styles.input}
          value={imageUri}
          onChangeText={setImageUri}
          placeholder="file:///... or https://..."
          placeholderTextColor="#8696a0"
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      {trimmedUri ? (
        <Image
          source={{ uri: trimmedUri }}
          accessibilityLabel="Preview"
          style={styles.preview}
          resizeMode="cover"
        />
      ) : null}

      <TouchableOpacity
        style={[styles.button, isDisabled && styles.buttonDisabled]}
        onPress={onSubmit}
        disabled={isDisabled}
        activeOpacity={0.8}
      >
        {mutation.isPending && <ActivityIndicator size="small" color="#0b141a" />}
        <Text style={styles.buttonText}>Update avatar</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 16,
  },
  hint: {
    fontSize: 13,
    color: '#8696a0',
  },
  field: {
    flexDirection: 'column',
    gap: 8,
  },
  label: {
    fontSize: 14,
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
  preview: {
    width: 220,
    height: 220,
    alignSelf: 'flex-start',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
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
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
})
