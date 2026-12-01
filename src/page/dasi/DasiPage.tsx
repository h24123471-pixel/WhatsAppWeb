import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native'

export function DasiPage() {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0b141a" />
      <Text style={styles.title}>WhatsAppWeb</Text>
      <Text style={styles.subtitle}>Dasi — src/page/dasi</Text>
      <Pressable style={styles.button}>
        <Text style={styles.buttonText}>Open</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b141a',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 10,
  },
  title: {
    color: '#e9edef',
    fontSize: 22,
    fontWeight: '700',
  },
  subtitle: {
    color: '#9aa0a6',
    fontSize: 13,
  },
  button: {
    marginTop: 12,
    backgroundColor: '#25d366',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
  },
  buttonText: {
    color: '#0b141a',
    fontSize: 14,
    fontWeight: '700',
  },
})
