import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { getPrivacy } from '../../api/user'
import { useSelectedDevice } from '../../hooks/use-device-guard'
import { toApiError } from '../../lib/api-error'
import { usePrivateQuery } from '../../lib/private-query'

export function PrivacyView() {
  const device = useSelectedDevice()
  const { data, isLoading, error } = usePrivateQuery({
    queryKey: ['privacy', device],
    queryFn: getPrivacy,
    enabled: !!device,
  })

  if (isLoading) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="small" color="#25d366" />
      </View>
    )
  }

  if (error) {
    return <Text style={styles.errorText}>{toApiError(error).message}</Text>
  }

  if (!data) return null

  return (
    <View style={styles.container}>
      <Row label="Who can add to groups" value={data.group_add} />
      <Row label="Who can see last seen" value={data.last_seen} />
      <Row label="Who can see status" value={data.status} />
      <Row label="Who can see profile photo" value={data.profile} />
      <Row label="Read receipts" value={data.read_receipts} />
    </View>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value || '—'}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 8,
  },
  centerBox: {
    height: 128,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
  },
  errorText: {
    fontSize: 13,
    color: '#f15c6d',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
  },
  label: {
    flex: 1,
    fontSize: 14,
    color: '#8696a0',
  },
  value: {
    fontSize: 14,
    fontFamily: 'monospace',
    color: '#e9edef',
  },
})
