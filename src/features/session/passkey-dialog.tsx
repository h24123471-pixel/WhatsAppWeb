import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { passkeyConfirm } from '../../api/app'
import { toApiError } from '../../lib/api-error'
import { onWsEvent } from '../../lib/events'
import { useDeviceStore } from '../../stores/device'

export type FeedbackHandler = (message: string, variant: 'success' | 'error') => void

interface PasskeyPrompt {
  deviceId: string
  code: string
}

export function PasskeyDialog({ onFeedback }: { onFeedback?: FeedbackHandler }) {
  const [prompt, setPrompt] = useState<PasskeyPrompt | null>(null)
  const [confirming, setConfirming] = useState(false)

  useEffect(
    () =>
      onWsEvent((event) => {
        const activeDeviceId = useDeviceStore.getState().selectedDeviceId?.trim() || null
        const result =
          event.result && typeof event.result === 'object'
            ? (event.result as { device_id?: string; code?: string })
            : null
        const eventDeviceId = result?.device_id?.trim() || null

        if (eventDeviceId && activeDeviceId && eventDeviceId !== activeDeviceId) {
          return
        }

        if (event.code === 'PASSKEY_CONFIRMATION') {
          if (result?.device_id && result.code) {
            setPrompt({ deviceId: result.device_id, code: result.code })
          }
        }
        if (event.code === 'PASSKEY_ERROR') {
          onFeedback?.(event.message || 'Passkey pairing failed', 'error')
          setPrompt(null)
        }
      }),
    [onFeedback],
  )

  const closePrompt = () => {
    if (confirming) return
    setPrompt(null)
  }

  const confirm = async () => {
    if (!prompt || confirming) return
    setConfirming(true)
    try {
      await passkeyConfirm(prompt.deviceId)
      onFeedback?.('Passkey confirmed', 'success')
      setPrompt(null)
    } catch (err) {
      onFeedback?.(toApiError(err).message, 'error')
    } finally {
      setConfirming(false)
    }
  }

  return (
    <Modal
      visible={prompt !== null}
      transparent
      animationType="fade"
      onRequestClose={closePrompt}
    >
      <Pressable style={styles.backdrop} onPress={closePrompt}>
        <Pressable style={styles.dialogCard} onPress={() => {}}>
          <Text style={styles.title}>Confirm passkey pairing</Text>
          <Text style={styles.description}>
            Device {prompt?.deviceId} received a passkey request. Confirm only if the code below
            matches the one shown on your phone.
          </Text>

          <View style={styles.codeBox}>
            <Text style={styles.codeText} selectable>
              {prompt?.code}
            </Text>
          </View>

          <View style={styles.footerRow}>
            <TouchableOpacity
              style={[styles.rejectBtn, confirming && styles.btnDisabled]}
              disabled={confirming}
              onPress={closePrompt}
              activeOpacity={0.8}
            >
              <Text style={styles.rejectBtnText}>Reject</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.confirmBtn, confirming && styles.btnDisabled]}
              disabled={confirming}
              onPress={() => void confirm()}
              activeOpacity={0.8}
            >
              {confirming ? <ActivityIndicator size="small" color="#0b141a" /> : null}
              <Text style={styles.confirmBtnText}>Codes match — confirm</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.82)',
    justifyContent: 'center',
    padding: 16,
  },
  dialogCard: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 380,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 18,
    gap: 14,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#e9edef',
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
    color: '#8696a0',
  },
  codeBox: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.35)',
    backgroundColor: '#0b141a',
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  codeText: {
    fontSize: 28,
    fontWeight: '700',
    fontFamily: 'monospace',
    letterSpacing: 6,
    color: '#25d366',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  rejectBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  rejectBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#e9edef',
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  confirmBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0b141a',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})
