import { useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { addDevice } from '../../api/devices'
import { toApiError } from '../../lib/api-error'
import { useDeviceStore } from '../../stores/device'

export function CreateDeviceDialog({
  onFeedback,
}: {
  onFeedback?: (message: string, variant: 'success' | 'error') => void
}) {
  const queryClient = useQueryClient()
  const selectDevice = useDeviceStore((state) => state.selectDevice)
  const [open, setOpen] = useState(false)
  const [deviceId, setDeviceId] = useState('')
  const [webhookUrl, setWebhookUrl] = useState('')
  const [webhookSecret, setWebhookSecret] = useState('')

  const mutation = useMutation({
    mutationFn: addDevice,
    onSuccess: (device) => {
      onFeedback?.(`Device ${device.id} added`, 'success')
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
      selectDevice(device.id)
      setOpen(false)
      setDeviceId('')
      setWebhookUrl('')
      setWebhookSecret('')
    },
    onError: (error) => onFeedback?.(toApiError(error).message, 'error'),
  })

  const onSubmit = () => {
    if (mutation.isPending) return
    mutation.mutate({
      device_id: deviceId.trim() || undefined,
      webhook_url: webhookUrl.trim() || undefined,
      webhook_secret: webhookSecret.trim() || undefined,
    })
  }

  return (
    <View>
      <TouchableOpacity
        style={styles.triggerBtn}
        onPress={() => setOpen(true)}
        activeOpacity={0.8}
      >
        <Text style={styles.triggerPlus}>+</Text>
        <Text style={styles.triggerText}>Add device</Text>
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.dialogCard} onPress={() => {}}>
            <View style={styles.header}>
              <Text style={styles.title}>Add device</Text>
              <Text style={styles.description}>
                Registers a device slot. Pair it with a phone afterwards via QR or pairing code.
              </Text>
            </View>

            <View style={styles.formStack}>
              <View style={styles.field}>
                <Text style={styles.label}>Device ID (optional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="auto-generated when empty"
                  placeholderTextColor="#8696a0"
                  value={deviceId}
                  onChangeText={setDeviceId}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Webhook URL (optional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="https://example.com/webhook"
                  placeholderTextColor="#8696a0"
                  value={webhookUrl}
                  onChangeText={setWebhookUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Webhook secret (optional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Optional signing secret"
                  placeholderTextColor="#8696a0"
                  value={webhookSecret}
                  onChangeText={setWebhookSecret}
                  autoCapitalize="none"
                  autoCorrect={false}
                  secureTextEntry
                />
              </View>

              <View style={styles.footer}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  disabled={mutation.isPending}
                  onPress={() => setOpen(false)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.submitBtn, mutation.isPending && styles.btnDisabled]}
                  disabled={mutation.isPending}
                  onPress={onSubmit}
                  activeOpacity={0.8}
                >
                  {mutation.isPending ? (
                    <ActivityIndicator size="small" color="#0b141a" />
                  ) : null}
                  <Text style={styles.submitBtnText}>Add device</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  triggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    borderRadius: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  triggerPlus: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 18,
    color: '#0b141a',
  },
  triggerText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  dialogCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 16,
    gap: 14,
  },
  header: {
    gap: 4,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#e9edef',
  },
  description: {
    fontSize: 13,
    color: '#8696a0',
    lineHeight: 18,
  },
  formStack: {
    flexDirection: 'column',
    gap: 14,
  },
  field: {
    flexDirection: 'column',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#0b141a',
    color: '#e9edef',
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    paddingTop: 4,
  },
  cancelBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})
