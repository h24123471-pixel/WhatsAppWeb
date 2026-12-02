import { useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getDeviceWebhook, updateDeviceWebhook, type DeviceWebhookConfig } from '../../api/devices'
import type { RegistryDevice } from '../../api/types'
import { toApiError } from '../../lib/api-error'
import { assertActiveConnection } from '../../lib/connection-guard'
import { usePrivateQuery } from '../../lib/private-query'
import { useConnection } from '../../stores/connection'

export type FeedbackHandler = (message: string, variant: 'success' | 'error') => void

export function DeviceWebhookDialog({
  device,
  open,
  onOpenChange,
  onFeedback,
}: {
  device: RegistryDevice
  open: boolean
  onOpenChange: (open: boolean) => void
  onFeedback?: FeedbackHandler
}) {
  const connectionId = useConnection((state: { connectionId: string | null }) => state.connectionId)
  const config = usePrivateQuery({
    queryKey: ['device-webhook', device.id],
    queryFn: () => getDeviceWebhook(device.id),
    enabled: open,
  })
  const loaded =
    open &&
    connectionId !== null &&
    config.isSuccess &&
    !config.isPlaceholderData &&
    config.data !== undefined

  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={() => onOpenChange(false)}
    >
      <Pressable style={styles.backdrop} onPress={() => onOpenChange(false)}>
        <Pressable style={styles.dialogCard} onPress={() => {}}>
          <View style={styles.header}>
            <Text style={styles.title}>Webhook for {device.display_name || device.id}</Text>
            <Text style={styles.description}>
              Events from this device are POSTed to the URL below. Leave the URL empty and save to
              disable the webhook.
            </Text>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            {loaded ? (
              <WebhookForm
                key={`${connectionId}:${device.id}`}
                device={device}
                connectionId={connectionId}
                initial={config.data}
                onOpenChange={onOpenChange}
                onFeedback={onFeedback}
              />
            ) : config.isError ? (
              <Text style={styles.errorText}>
                Couldn&apos;t load this device&apos;s webhook from the current server. Save stays
                disabled until that configuration loads.
              </Text>
            ) : (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="small" color="#25d366" />
              </View>
            )}
          </ScrollView>

          <View style={styles.topCloseRow}>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => onOpenChange(false)}
              activeOpacity={0.8}
            >
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function WebhookForm({
  device,
  connectionId,
  initial,
  onOpenChange,
  onFeedback,
}: {
  device: RegistryDevice
  connectionId: string
  initial: DeviceWebhookConfig
  onOpenChange: (open: boolean) => void
  onFeedback?: FeedbackHandler
}) {
  const queryClient = useQueryClient()
  const [url, setUrl] = useState(initial.webhook_url)
  const [secret, setSecret] = useState(initial.webhook_secret)
  const [events, setEvents] = useState(initial.webhook_events)
  const [insecureSkipVerify, setInsecureSkipVerify] = useState(initial.webhook_insecure_skip_verify)

  const save = useMutation({
    mutationFn: () => {
      assertActiveConnection(connectionId)
      return updateDeviceWebhook(device.id, {
        webhook_url: url.trim(),
        webhook_secret: secret.trim(),
        webhook_events: events.trim(),
        webhook_insecure_skip_verify: insecureSkipVerify,
      })
    },
    onSuccess: () => {
      onFeedback?.(`Webhook updated for ${device.id}`, 'success')
      void queryClient.invalidateQueries({ queryKey: ['device-webhook', device.id] })
      onOpenChange(false)
    },
    onError: (error) => onFeedback?.(toApiError(error).message, 'error'),
  })

  const onSubmit = () => {
    if (save.isPending) return
    save.mutate()
  }

  return (
    <View style={styles.formStack}>
      <View style={styles.field}>
        <Text style={styles.label}>Webhook URL</Text>
        <TextInput
          style={styles.input}
          placeholder="https://example.com/webhook"
          placeholderTextColor="#8696a0"
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Secret (optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="used to sign payloads (X-Hub-Signature-256)"
          placeholderTextColor="#8696a0"
          value={secret}
          onChangeText={setSecret}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Events (optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="comma-separated; empty forwards all events"
          placeholderTextColor="#8696a0"
          value={events}
          onChangeText={setEvents}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Skip TLS certificate verification (insecure)</Text>
        <Switch
          value={insecureSkipVerify}
          onValueChange={setInsecureSkipVerify}
          trackColor={{ false: '#2a3942', true: '#128c7e' }}
          thumbColor={insecureSkipVerify ? '#25d366' : '#8696a0'}
        />
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.saveBtn, save.isPending && styles.btnDisabled]}
          disabled={save.isPending}
          onPress={onSubmit}
          activeOpacity={0.8}
        >
          {save.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
          <Text style={styles.saveBtnText}>Save webhook</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  dialogCard: {
    maxHeight: '86%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 16,
    gap: 12,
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
  body: {
    flexGrow: 0,
  },
  bodyContent: {
    paddingVertical: 2,
  },
  loadingBox: {
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: 13,
    color: '#f15c6d',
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchLabel: {
    flex: 1,
    fontSize: 13,
    color: '#e9edef',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingTop: 4,
  },
  topCloseRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: '#222e35',
    paddingTop: 10,
  },
  closeBtn: {
    borderRadius: 8,
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  closeBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})
