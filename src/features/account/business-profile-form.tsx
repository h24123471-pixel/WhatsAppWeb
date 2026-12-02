import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { getBusinessProfile, type BusinessProfileResponse } from '../../api/user'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useRecipientJid } from '../../stores/recipient'

export function BusinessProfileForm() {
  const jid = useRecipientJid()
  const mutation = useActionMutation(getBusinessProfile, {
    successMessage: 'Business profile fetched',
  })

  const onSubmit = () => {
    if (!jid || mutation.isPending) return
    mutation.mutate(jid)
  }

  const isDisabled = mutation.isPending || !jid

  return (
    <View style={styles.container}>
      <Text style={styles.hint}>
        Works only with WhatsApp Business accounts that have a public profile.
      </Text>

      <TouchableOpacity
        style={[styles.button, isDisabled && styles.buttonDisabled]}
        onPress={onSubmit}
        disabled={isDisabled}
        activeOpacity={0.8}
      >
        {mutation.isPending && <ActivityIndicator size="small" color="#0b141a" />}
        <Text style={styles.buttonText}>Get business profile</Text>
      </TouchableOpacity>

      {mutation.data ? <BusinessProfileResult data={mutation.data} /> : null}
    </View>
  )
}

function BusinessProfileResult({ data }: { data: BusinessProfileResponse }) {
  return (
    <View style={styles.resultCard}>
      <Row label="JID" value={data.jid} />
      {data.email ? <Row label="Email" value={data.email} /> : null}
      {data.address ? <Row label="Address" value={data.address} /> : null}
      {data.business_hours_timezone ? (
        <Row label="Timezone" value={data.business_hours_timezone} />
      ) : null}

      {data.categories && data.categories.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.muted}>Categories</Text>
          <Text style={styles.mono}>{data.categories.map((c) => c.name).join(', ')}</Text>
        </View>
      ) : null}

      {data.business_hours && data.business_hours.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.muted}>Business hours</Text>
          <View style={styles.hoursList}>
            {data.business_hours.map((h) => (
              <Text key={h.day_of_week} style={styles.mono}>
                {h.day_of_week}: {h.open_time || '—'} - {h.close_time || '—'} ({h.mode})
              </Text>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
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
  section: {
    flexDirection: 'column',
    gap: 4,
    marginTop: 2,
  },
  hoursList: {
    flexDirection: 'column',
    gap: 2,
  },
  muted: {
    fontSize: 13,
    color: '#8696a0',
  },
  mono: {
    fontSize: 13,
    fontFamily: 'monospace',
    color: '#e9edef',
  },
  rowValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontFamily: 'monospace',
    color: '#e9edef',
  },
})
