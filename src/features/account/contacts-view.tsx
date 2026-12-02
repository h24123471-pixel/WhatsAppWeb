import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { listContacts } from '../../api/user'
import { useSelectedDevice } from '../../hooks/use-device-guard'
import { toApiError } from '../../lib/api-error'
import { usePrivateQuery } from '../../lib/private-query'

export function ContactsView() {
  const device = useSelectedDevice()
  const { data, isLoading, error } = usePrivateQuery({
    queryKey: ['contacts', device],
    queryFn: listContacts,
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

  const contacts = data?.data ?? []
  if (contacts.length === 0) {
    return <Text style={styles.emptyText}>No contacts synced.</Text>
  }

  return (
    <View style={styles.container}>
      <Text style={styles.countText}>{contacts.length} contacts</Text>
      <FlatList
        data={contacts}
        keyExtractor={(item) => item.jid}
        style={styles.list}
        renderItem={({ item, index }) => (
          <View style={[styles.row, index > 0 && styles.rowBorder]}>
            <Text style={styles.nameText} numberOfLines={1} ellipsizeMode="tail">
              {item.name || '—'}
            </Text>
            <Text style={styles.jidText}>{item.jid.split('@')[0]}</Text>
          </View>
        )}
      />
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
  emptyText: {
    fontSize: 13,
    color: '#8696a0',
  },
  countText: {
    fontSize: 12,
    color: '#8696a0',
  },
  list: {
    maxHeight: 288,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#222e35',
  },
  nameText: {
    flex: 1,
    fontSize: 14,
    color: '#e9edef',
  },
  jidText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#8696a0',
  },
})
