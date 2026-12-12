import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import type { RegistryDevice } from '../../api/types'

export type FeedbackHandler = (message: string, variant: 'success' | 'error') => void

export function LoginQrDialog({
  device,
  onOpenChange,
  onNavigatePhonePairing,
}: {
  device: RegistryDevice | null
  onOpenChange?: (open: boolean) => void
  onNavigatePhonePairing?: () => void
  onLoginSuccess?: () => void
  onFeedback?: FeedbackHandler
}) {
  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.heading}>QR Screen (Plain Test)</Text>
        <Text style={styles.subtext}>
          {device
            ? `Device: ${device.display_name || device.id}`
            : 'No device selected'}
        </Text>
        <Text style={styles.note}>
          Network requests, QR image, and icons are disabled for stability testing.
        </Text>

        <View style={styles.actions}>
          {onNavigatePhonePairing ? (
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={onNavigatePhonePairing}
              activeOpacity={0.8}
            >
              <Text style={styles.secondaryBtnText}>Phone pairing</Text>
            </TouchableOpacity>
          ) : null}

          {onOpenChange ? (
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => onOpenChange(false)}
              activeOpacity={0.8}
            >
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0b141a',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 24,
    paddingVertical: 28,
    gap: 12,
  },
  heading: {
    fontSize: 20,
    fontWeight: '600',
    color: '#e9edef',
  },
  subtext: {
    fontSize: 14,
    color: '#25d366',
  },
  note: {
    fontSize: 13,
    lineHeight: 19,
    color: '#8696a0',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  secondaryBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e9edef',
  },
  closeBtn: {
    borderRadius: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  closeBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
})
