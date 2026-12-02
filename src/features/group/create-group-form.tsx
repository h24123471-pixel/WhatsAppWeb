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
import { createGroup } from '../../api/group'
import { useActionMutation } from '../../hooks/use-action-mutation'

/** Split a textarea into a trimmed list, one entry per line or comma. */
function parseList(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export function CreateGroupForm() {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [participants, setParticipants] = useState('')

  const mutation = useActionMutation(createGroup, {
    successMessage: 'Group created',
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['groups'] }),
  })

  const trimmedTitle = title.trim()
  const isDisabled = mutation.isPending || !trimmedTitle

  const onSubmit = () => {
    if (isDisabled) return
    mutation.mutate({ title: trimmedTitle, participants: parseList(participants) })
  }

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>Group name</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter group name"
          placeholderTextColor="#8696a0"
          value={title}
          onChangeText={setTitle}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Participants</Text>
        <TextInput
          style={[styles.input, styles.textarea]}
          placeholder="628xxxxxxxxxx, one per line or comma-separated"
          placeholderTextColor="#8696a0"
          value={participants}
          onChangeText={setParticipants}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <TouchableOpacity
        style={[styles.button, isDisabled && styles.buttonDisabled]}
        onPress={onSubmit}
        disabled={isDisabled}
        activeOpacity={0.8}
      >
        {mutation.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
        <Text style={styles.buttonText}>Create group</Text>
      </TouchableOpacity>

      {mutation.data ? (
        <View style={styles.resultBox}>
          <Text style={styles.resultText}>{JSON.stringify(mutation.data, null, 2)}</Text>
        </View>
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
  textarea: {
    minHeight: 96,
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
  },
  resultText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#e9edef',
  },
})
