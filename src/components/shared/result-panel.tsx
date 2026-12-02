import { ScrollView, StyleSheet, Text, View } from 'react-native'

export function ResultPanel({ result }: { result: unknown }) {
  if (result === undefined || result === null) return null

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.checkMark}>✓</Text>
        <Text style={styles.title}>Success</Text>
      </View>

      <ScrollView style={styles.jsonScroll} horizontal>
        <Text style={styles.jsonText} selectable>
          {JSON.stringify(result, null, 2)}
        </Text>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.35)',
    backgroundColor: 'rgba(37, 211, 102, 0.08)',
    padding: 12,
    gap: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkMark: {
    fontSize: 14,
    fontWeight: '700',
    color: '#25d366',
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: '#25d366',
  },
  jsonScroll: {
    maxHeight: 240,
  },
  jsonText: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: 'monospace',
    color: '#e9edef',
  },
})
