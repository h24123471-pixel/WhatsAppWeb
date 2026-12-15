import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import type { RegistryDevice } from '../../api/types'

export type FeedbackHandler = (message: string, variant: 'success' | 'error') => void

const STEPS = [
  'Tap Continue below to move to device pairing.',
  'Choose phone number pairing and enter your pairing code.',
  'Confirm the pairing on your phone to start messaging.',
]

const BENEFITS = [
  'Fast and clean interface designed for everyday messaging.',
  'Easy device pairing using a pairing code without complex setup.',
  'Real-time updates and smooth chat navigation.',
  'Built to stay responsive and reliable across sessions.',
  'Simple controls to manage your connected devices.',
]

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
  const handleContinue = () => {
    if (onNavigatePhonePairing) {
      onNavigatePhonePairing()
      return
    }
    onOpenChange?.(false)
  }

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>WA</Text>
          </View>
          <View style={styles.titleBlock}>
            <Text style={styles.heading}>Welcome</Text>
            {device ? (
              <Text style={styles.deviceLabel}>
                Device: {device.display_name || device.id}
              </Text>
            ) : null}
          </View>
        </View>

        <Text style={styles.message}>
          Thank you for installing WhatsApp Web for Android. Follow the steps
          below to get started and tap Continue to pair your device.
        </Text>

        <View style={styles.sectionBox}>
          <Text style={styles.sectionTitle}>How to get started</Text>
          <View style={styles.list}>
            {STEPS.map((step, index) => (
              <View key={step} style={styles.itemRow}>
                <View style={styles.numCircle}>
                  <Text style={styles.numText}>{index + 1}</Text>
                </View>
                <Text style={styles.itemText}>{step}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.sectionBox}>
          <Text style={styles.sectionTitle}>Benefits of using this app</Text>
          <View style={styles.list}>
            {BENEFITS.map((benefit, index) => (
              <View key={benefit} style={styles.itemRow}>
                <View style={styles.benefitCircle}>
                  <Text style={styles.benefitNumText}>{index + 1}</Text>
                </View>
                <Text style={styles.itemText}>{benefit}</Text>
              </View>
            ))}
          </View>
        </View>

        <TouchableOpacity
          style={styles.continueBtn}
          onPress={handleContinue}
          activeOpacity={0.8}
        >
          <Text style={styles.continueBtnText}>Continue</Text>
        </TouchableOpacity>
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
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  titleBlock: {
    flex: 1,
    gap: 1,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(37, 211, 102, 0.14)',
    borderWidth: 1,
    borderColor: '#25d366',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#25d366',
  },
  heading: {
    fontSize: 17,
    fontWeight: '700',
    color: '#e9edef',
  },
  deviceLabel: {
    fontSize: 11,
    color: '#8696a0',
  },
  message: {
    fontSize: 11.5,
    lineHeight: 15.5,
    color: '#aebac1',
  },
  sectionBox: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#0b141a',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#e9edef',
  },
  list: {
    gap: 5,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  numCircle: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#2a3942',
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#e9edef',
  },
  benefitCircle: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: 'rgba(37, 211, 102, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitNumText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#25d366',
  },
  itemText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 14.5,
    color: '#e9edef',
  },
  continueBtn: {
    width: '100%',
    marginTop: 2,
    borderRadius: 10,
    backgroundColor: '#25d366',
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0b141a',
  },
})
