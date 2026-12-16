import { StyleSheet, Switch, Text, TextInput, View } from 'react-native'
import { Search } from 'lucide-react-native'

export function ChatListFilters({
  search,
  onChangeSearch,
  hasMedia,
  onChangeHasMedia,
}: {
  search: string
  onChangeSearch: (value: string) => void
  hasMedia: boolean
  onChangeHasMedia: (value: boolean) => void
}) {
  return (
    <View style={styles.filterBox}>
      <View style={styles.searchWrap}>
        <Search size={15} color="#8696a0" strokeWidth={2} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search chats & groups"
          placeholderTextColor="#8696a0"
          value={search}
          onChangeText={onChangeSearch}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>
      <View style={styles.switchRow}>
        <Switch
          value={hasMedia}
          onValueChange={onChangeHasMedia}
          trackColor={{ false: '#2a3942', true: 'rgba(37, 211, 102, 0.45)' }}
          thumbColor={hasMedia ? '#25d366' : '#8696a0'}
        />
        <Text style={styles.switchLabel}>Media only</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  filterBox: {
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#202c33',
    borderRadius: 8,
    paddingHorizontal: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    height: 38,
    fontSize: 14,
    color: '#e9edef',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  switchLabel: {
    fontSize: 13,
    color: '#e9edef',
  },
})
