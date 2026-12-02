import { useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { setGroupAnnounce } from '../../api/group'
import { useActionMutation } from '../../hooks/use-action-mutation'

export function SetAnnounceForm({
  groupJid,
  initialAnnounce = false,
}: {
  groupJid: string
  initialAnnounce?: boolean
}) {
  const [announce, setAnnounce] = useState(initialAnnounce)

  const mutation = useActionMutation(setGroupAnnounce, { successMessage: 'Announce mode updated' })

  const onSubmit = () => {
    if (mutation.isPending) return
    mutation.mutate({ group_id: groupJid, announce })
  }

  return (
    <View style={styles.container}>
      <View style={styles.switchRow}>
        <Switch
          value={announce}
          onValueChange={setAnnounce}
          trackColor={{ false: '#2a3942', true: '#128c7e' }}
          thumbColor={announce ? '#25d366' : '#8696a0'}
        />
        <Text style={styles.switchLabel}>Announce mode (only admins can send messages)</Text>
      </View>

      <TouchableOpacity
        style={[styles.button, mutation.isPending && styles.buttonDisabled]}
        onPress={onSubmit}
        disabled={mutation.isPending}
        activeOpacity={0.8}
      >
        {mutation.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
        <Text style={styles.buttonText}>Update announce</Text>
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
    maxHeight: 220,
  },
  resultText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#e9edef',
  },
})
