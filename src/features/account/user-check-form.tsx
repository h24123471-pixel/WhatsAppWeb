import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { checkUser } from '../../api/user'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useRecipientJid } from '../../stores/recipient'

export function UserCheckForm() {
  const jid = useRecipientJid()
  const mutation = useActionMutation(checkUser, { successMessage: 'Check completed' })

  const isDisabled = mutation.isPending || !jid

  const onSubmit = () => {
    if (isDisabled) return
    mutation.mutate(jid)
  }

  const onWhatsApp = mutation.data?.is_on_whatsapp

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.button, isDisabled && styles.buttonDisabled]}
        onPress={onSubmit}
        disabled={isDisabled}
        activeOpacity={0.8}
      >
        {mutation.isPending && <ActivityIndicator size="small" color="#0b141a" />}
        <Text style={styles.buttonText}>Check</Text>
      </TouchableOpacity>

      {mutation.data ? (
        <View
          style={[
            styles.resultBox,
            onWhatsApp ? styles.resultSuccess : styles.resultError,
          ]}
        >
          <Text
            style={[
              styles.resultText,
              onWhatsApp ? styles.resultTextSuccess : styles.resultTextError,
            ]}
          >
            {onWhatsApp ? '✓ User is on WhatsApp' : '✕ User is not on WhatsApp'}
          </Text>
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
  resultBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 8,
    borderWidth: 1,
    padding: 12,
  },
  resultSuccess: {
    borderColor: 'rgba(37, 211, 102, 0.35)',
    backgroundColor: 'rgba(37, 211, 102, 0.08)',
  },
  resultError: {
    borderColor: 'rgba(241, 92, 109, 0.35)',
    backgroundColor: 'rgba(241, 92, 109, 0.08)',
  },
  resultText: {
    fontSize: 14,
    fontWeight: '500',
  },
  resultTextSuccess: {
    color: '#25d366',
  },
  resultTextError: {
    color: '#f15c6d',
  },
})
