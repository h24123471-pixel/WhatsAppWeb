import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { getUserInfo, type UserInfoResponse } from '../../api/user'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useRecipientJid } from '../../stores/recipient'

export function UserInfoForm() {
  const jid = useRecipientJid()
  const mutation = useActionMutation(getUserInfo, { successMessage: 'User info fetched' })

  const isDisabled = mutation.isPending || !jid

  const onSubmit = () => {
    if (isDisabled) return
    mutation.mutate(jid)
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.button, isDisabled && styles.buttonDisabled]}
        onPress={onSubmit}
        disabled={isDisabled}
        activeOpacity={0.8}
      >
        {mutation.isPending && <ActivityIndicator size="small" color="#0b141a" />}
        <Text style={styles.buttonText}>Search</Text>
      </TouchableOpacity>

      {mutation.data ? <UserInfoResult data={mutation.data} /> : null}
    </View>
  )
}

function UserInfoResult({ data }: { data: UserInfoResponse }) {
  const user = data.data[0]
  return (
    <View style={styles.resultCard}>
      {data.resolved_phone ? <Row label="Resolved phone" value={data.resolved_phone} /> : null}
      {data.resolved_lid ? <Row label="Resolved LID" value={data.resolved_lid} /> : null}
      {user?.verified_name ? <Row label="Verified name" value={user.verified_name} /> : null}
      {user?.name ? <Row label="Name" value={user.name} /> : null}
      {user?.status ? <Row label="Status" value={user.status} /> : null}
      {user ? <Row label="Devices" value={String(user.devices?.length ?? 0)} /> : null}
    </View>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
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
  resultCard: {
    flexDirection: 'column',
    gap: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 12,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 16,
  },
  label: {
    fontSize: 13,
    color: '#8696a0',
  },
  value: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontFamily: 'monospace',
    color: '#e9edef',
  },
})
