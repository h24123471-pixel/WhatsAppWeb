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
import { useQueryClient } from '@tanstack/react-query'
import { joinGroupWithLink } from '../../api/group'
import { useActionMutation } from '../../hooks/use-action-mutation'

export function JoinWithLinkForm() {
  const queryClient = useQueryClient()
  const [link, setLink] = useState('')

  const mutation = useActionMutation(joinGroupWithLink, {
    successMessage: 'Joined group',
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['groups'] }),
  })

  const trimmedLink = link.trim()
  const isDisabled = mutation.isPending || !trimmedLink

  const onSubmit = () => {
    if (isDisabled) return
    mutation.mutate({ link: trimmedLink })
  }

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>Invite link</Text>
        <TextInput
          style={styles.input}
          placeholder="https://chat.whatsapp.com/xxxxxxxx"
          placeholderTextColor="#8696a0"
          value={link}
          onChangeText={setLink}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
      </View>

      <TouchableOpacity
        style={[styles.button, isDisabled && styles.buttonDisabled]}
        onPress={onSubmit}
        disabled={isDisabled}
        activeOpacity={0.8}
      >
        {mutation.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
        <Text style={styles.buttonText}>Join group</Text>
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
    gap: 16,
  },
  field: {
    flexDirection: 'column',
    gap: 6,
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
    maxHeight: 240,
  },
  resultText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#e9edef',
  },
})
