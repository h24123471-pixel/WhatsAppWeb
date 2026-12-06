import { StyleSheet, Text, View } from 'react-native'
import { Smartphone } from 'lucide-react-native'
import { useDeviceStore } from '../stores/device'

/** Renders a banner when no device is selected; feature screens gate on this. */
export function DeviceGuard() {
  return (
    <View style={styles.card}>
      <View style={styles.iconBadge}>
        <Smartphone size={20} color="#25d366" strokeWidth={2} />
      </View>
      <Text style={styles.title}>No device selected</Text>
      <Text style={styles.hint}>
        Select a device from the top bar or pair a device to use device-scoped actions.
      </Text>
    </View>
  )
}

export function useSelectedDevice(): string | null {
  return useDeviceStore((state) => state.selectedDeviceId)
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 20,
    paddingVertical: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(37, 211, 102, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: '#e9edef',
    textAlign: 'center',
  },
  hint: {
    fontSize: 13,
    lineHeight: 19,
    color: '#8696a0',
    textAlign: 'center',
    maxWidth: 320,
  },
})
