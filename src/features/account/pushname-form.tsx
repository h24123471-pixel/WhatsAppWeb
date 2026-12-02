import { useState } from 'react'
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { changePushName } from '../../api/user'
import { useActionMutation } from '../../hooks/use-action-mutation'

export function PushnameForm() {
  const [pushName, setPushName] = useState('')
  const queryClient = useQueryClient()

  const mutation = useActionMutation(changePushName, {
    successMessage: 'Push name updated',
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
    },
  })

  const trimmedName = pushName.trim()
  const isDisabled = mutation.isPending || !trimmedName

  const onSubmit = () => {
    if (isDisabled) return
    mutation.mutate(trimmedName)
  }

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>New push name</Text>
        <TextInput
          style={styles.input}
          value={pushName}
          onChangeText={setPushName}
          placeholder="Your display name"
          placeholderTextColor="#8696a0"
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={onSubmit}
        />
      </View>

      <TouchableOpacity
        style={[styles.button, isDisabled && styles.buttonDisabled]}
        onPress={onSubmit}
        disabled={isDisabled}
        activeOpacity={0.8}
      >
        {mutation.isPending && <ActivityIndicator size="small" color="#0b141a" />}
        <Text style={styles.buttonText}>Update push name</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 16,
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
