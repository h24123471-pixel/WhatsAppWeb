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
import {
  deleteChatwootConfig,
  getChatwootConfig,
  saveChatwootConfig,
  type ChatwootConfig,
} from '../../api/chatwoot'
import type { RegistryDevice } from '../../api/types'
import { useAppInfo } from '../../hooks/use-app-info'
import { toApiError } from '../../lib/api-error'
import { scopedQueryKey, usePrivateQuery } from '../../lib/private-query'
import { rerootServerUrl } from '../../lib/url'
import { useConnection } from '../../stores/connection'

export type FeedbackHandler = (message: string, variant: 'success' | 'error') => void

export function DeviceChatwootDialog({
  device,
  open,
  onOpenChange,
  onFeedback,
  onCopyUrl,
}: {
  device: RegistryDevice
  open: boolean
  onOpenChange: (open: boolean) => void
  onFeedback?: FeedbackHandler
  onCopyUrl?: (url: string) => void | Promise<void>
}) {
  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={() => onOpenChange(false)}
    >
      <Pressable style={styles.backdrop} onPress={() => onOpenChange(false)}>
        <Pressable style={styles.dialogCard} onPress={() => {}}>
          <View style={styles.dialogHeader}>
            <Text style={styles.dialogTitle}>
              Chatwoot for {device.display_name || device.id}
            </Text>
            <Text style={styles.dialogDescription}>
              Route this device&apos;s chats to its own Chatwoot inbox. Once any device has a
              config, devices without one are skipped.
            </Text>
          </View>

          <ScrollView style={styles.dialogBody} contentContainerStyle={styles.dialogBodyContent}>
            {/* Content unmounts on close, so every open starts a fresh draft. */}
            {open ? (
              <ChatwootEditor
                device={device}
                onFeedback={onFeedback}
                onCopyUrl={onCopyUrl}
              />
            ) : null}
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

function ChatwootEditor({
  device,
  onFeedback,
  onCopyUrl,
}: {
  device: RegistryDevice
  onFeedback?: FeedbackHandler
  onCopyUrl?: (url: string) => void | Promise<void>
}) {
  const queryKey = ['device-chatwoot', device.id]
  const config = usePrivateQuery({ queryKey, queryFn: () => getChatwootConfig(device.id) })

  if (config.isError && config.data === undefined) {
    return <Text style={styles.errorText}>{toApiError(config.error).message}</Text>
  }

  // Seed the form from a fetch made for this open, not from an older cached copy.
  if (!config.isFetchedAfterMount || config.data === undefined) {
    return (
      <View style={styles.loadingBox}>
        <ActivityIndicator size="small" color="#25d366" />
      </View>
    )
  }

  // Remount when a config is created or deleted so the draft starts from what now exists.
  return (
    <ChatwootForm
      key={config.data ? 'existing' : 'new'}
      device={device}
      queryKey={queryKey}
      existing={config.data}
      onFeedback={onFeedback}
      onCopyUrl={onCopyUrl}
    />
  )
}

function ChatwootForm({
  device,
  queryKey,
  existing,
  onFeedback,
  onCopyUrl,
}: {
  device: RegistryDevice
  queryKey: string[]
  existing: ChatwootConfig | null
  onFeedback?: FeedbackHandler
  onCopyUrl?: (url: string) => void | Promise<void>
}) {
  const queryClient = useQueryClient()
  const connectionId = useConnection(
    (state: ReturnType<typeof useConnection.getState>) => state.connectionId,
  )
  // Seeded once: later query updates must not overwrite what the user is editing.
  const [url, setUrl] = useState(existing?.chatwoot_url ?? '')
  const [accountId, setAccountId] = useState(existing ? String(existing.account_id) : '')
  const [inboxId, setInboxId] = useState(existing ? String(existing.inbox_id) : '')
  const [token, setToken] = useState('')
  const [secret, setSecret] = useState('')
  const [removeSecret, setRemoveSecret] = useState(false)
  const [enabled, setEnabled] = useState(existing?.enabled ?? true)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const save = useMutation({
    mutationFn: () =>
      saveChatwootConfig(device.id, {
        chatwoot_url: url.trim(),
        account_id: Number(accountId),
        inbox_id: Number(inboxId),
        api_token: token.trim() || undefined,
        enabled,
        webhook_secret: removeSecret ? '' : secret.trim() || undefined,
      }),
    onSuccess: (saved) => {
      onFeedback?.(`Chatwoot config saved for ${device.id}`, 'success')
      queryClient.setQueryData(scopedQueryKey(queryKey, connectionId), saved)
      setToken('')
      setSecret('')
      setRemoveSecret(false)
    },
    onError: (error) => onFeedback?.(toApiError(error).message, 'error'),
  })

  const remove = useMutation({
    mutationFn: () => deleteChatwootConfig(device.id),
    onSuccess: () => {
      setConfirmDelete(false)
      onFeedback?.(`Chatwoot config removed for ${device.id}`, 'success')
      queryClient.setQueryData(scopedQueryKey(queryKey, connectionId), null)
    },
    onError: (error) => onFeedback?.(toApiError(error).message, 'error'),
  })

  const busy = save.isPending || remove.isPending
  const isSaveDisabled =
    busy ||
    !url.trim() ||
    !Number.isFinite(Number(accountId)) ||
    Number(accountId) < 1 ||
    !Number.isFinite(Number(inboxId)) ||
    Number(inboxId) < 1 ||
    (!existing && !token.trim())

  const onSubmit = () => {
    if (isSaveDisabled) return
    save.mutate()
  }

  return (
    <View style={styles.formStack}>
      {existing ? <WebhookUrl config={existing} onCopyUrl={onCopyUrl} /> : null}

      <View style={styles.field}>
        <Text style={styles.label}>Chatwoot URL</Text>
        <TextInput
          style={styles.input}
          placeholder="https://app.chatwoot.com"
          placeholderTextColor="#8696a0"
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
      </View>

      <View style={styles.gridRow}>
        <View style={[styles.field, styles.gridCol]}>
          <Text style={styles.label}>Account ID</Text>
          <TextInput
            style={styles.input}
            placeholder="1"
            placeholderTextColor="#8696a0"
            value={accountId}
            onChangeText={setAccountId}
            keyboardType="number-pad"
          />
        </View>
        <View style={[styles.field, styles.gridCol]}>
          <Text style={styles.label}>Inbox ID</Text>
          <TextInput
            style={styles.input}
            placeholder="1"
            placeholderTextColor="#8696a0"
            value={inboxId}
            onChangeText={setInboxId}
            keyboardType="number-pad"
          />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>API token</Text>
        <TextInput
          style={styles.input}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          placeholder={
            existing ? `stored (${existing.api_token}) — leave blank to keep` : 'Enter API token'
          }
          placeholderTextColor="#8696a0"
          value={token}
          onChangeText={setToken}
        />
      </View>

      <View style={styles.field}>
        <View style={styles.secretHeader}>
          <Text style={styles.label}>Webhook secret (optional)</Text>
          {removeSecret ? (
            <View style={[styles.badge, styles.badgeDestructive]}>
              <Text style={styles.badgeDestructiveText}>Removed on save</Text>
            </View>
          ) : (
            <View
              style={[
                styles.badge,
                existing?.webhook_secret_set ? styles.badgeActive : styles.badgeOutline,
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  existing?.webhook_secret_set ? styles.badgeActiveText : styles.badgeOutlineText,
                ]}
              >
                {existing?.webhook_secret_set ? 'Set' : 'Not set'}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.inlineRow}>
          <TextInput
            style={[styles.input, styles.flex1, removeSecret && styles.inputDisabled]}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            editable={!removeSecret}
            placeholder={
              existing?.webhook_secret_set
                ? 'leave blank to keep the stored secret'
                : "the inbox API channel's secret"
            }
            placeholderTextColor="#8696a0"
            value={secret}
            onChangeText={setSecret}
          />
          {existing?.webhook_secret_set ? (
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => {
                setSecret('')
                setRemoveSecret(!removeSecret)
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.outlineBtnText}>{removeSecret ? 'Keep' : 'Remove'}</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <Text style={styles.hintText}>
          Without one, the global CHATWOOT_WEBHOOK_SECRET protects this device&apos;s webhooks.
        </Text>
      </View>

      <View style={styles.switchRow}>
        <Text style={styles.label}>Enabled</Text>
        <Switch
          value={enabled}
          onValueChange={setEnabled}
          trackColor={{ false: '#2a3942', true: '#128c7e' }}
          thumbColor={enabled ? '#25d366' : '#8696a0'}
        />
      </View>

      <View style={styles.footerRow}>
        {existing ? (
          <TouchableOpacity
            style={[styles.deleteBtn, busy && styles.btnDisabled]}
            disabled={busy}
            onPress={() => setConfirmDelete(true)}
            activeOpacity={0.8}
          >
            {remove.isPending ? (
              <ActivityIndicator size="small" color="#f15c6d" />
            ) : (
              <Text style={styles.deleteBtnText}>🗑 Delete config</Text>
            )}
          </TouchableOpacity>
        ) : (
          <View />
        )}

        <TouchableOpacity
          style={[styles.saveBtn, isSaveDisabled && styles.btnDisabled]}
          disabled={isSaveDisabled}
          onPress={onSubmit}
          activeOpacity={0.8}
        >
          {save.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
          <Text style={styles.saveBtnText}>Save config</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={confirmDelete}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmDelete(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setConfirmDelete(false)}>
          <Pressable style={styles.confirmCard} onPress={() => {}}>
            <Text style={styles.confirmTitle}>Delete Chatwoot config for {device.id}?</Text>
            <Text style={styles.confirmDescription}>
              This also removes the links between its WhatsApp messages and Chatwoot
              conversations. The action cannot be undone.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={styles.outlineBtn}
                onPress={() => setConfirmDelete(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.outlineBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmDeleteBtn, remove.isPending && styles.btnDisabled]}
                disabled={remove.isPending}
                onPress={() => remove.mutate()}
                activeOpacity={0.8}
              >
                <Text style={styles.confirmDeleteBtnText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

/** The per-device URL to paste into the Chatwoot inbox, made absolute when the server sent a path. */
function WebhookUrl({
  config,
  onCopyUrl,
}: {
  config: ChatwootConfig
  onCopyUrl?: (url: string) => void | Promise<void>
}) {
  const baseUrl = useConnection(
    (state: ReturnType<typeof useConnection.getState>) => state.baseUrl,
  )
  const { data: info } = useAppInfo()
  const webhookUrl = config.webhook_url.startsWith('/')
    ? rerootServerUrl(baseUrl ?? '', config.webhook_url, info?.base_path ?? '')
    : config.webhook_url

  const copy = async () => {
    try {
      await onCopyUrl?.(webhookUrl)
    } catch {
      // Handled by caller if needed.
    }
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>Inbox webhook URL</Text>
      <View style={styles.inlineRow}>
        <TextInput
          style={[styles.input, styles.flex1, styles.monoInput]}
          value={webhookUrl}
          editable={false}
          selectTextOnFocus
        />
        <TouchableOpacity
          style={styles.outlineBtn}
          accessibilityLabel="Copy"
          onPress={copy}
          activeOpacity={0.8}
        >
          <Text style={styles.outlineBtnText}>Copy</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.hintText}>
        Set this on the Chatwoot inbox so agent replies route back to this device.
      </Text>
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
    maxHeight: '88%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 16,
    gap: 12,
  },
  dialogHeader: {
    gap: 4,
  },
  dialogTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#e9edef',
  },
  dialogDescription: {
    fontSize: 13,
    color: '#8696a0',
    lineHeight: 18,
  },
  dialogBody: {
    flexGrow: 0,
  },
  dialogBodyContent: {
    paddingBottom: 4,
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
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#202c33',
  },
  closeBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  loadingBox: {
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: 13,
    color: '#f15c6d',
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
  monoInput: {
    fontFamily: 'monospace',
    fontSize: 12,
  },
  inputDisabled: {
    opacity: 0.5,
  },
  flex1: {
    flex: 1,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
  },
  gridCol: {
    flex: 1,
  },
  secretHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeActive: {
    borderColor: 'rgba(37, 211, 102, 0.35)',
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
  },
  badgeActiveText: {
    color: '#25d366',
  },
  badgeOutline: {
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
  },
  badgeOutlineText: {
    color: '#8696a0',
  },
  badgeDestructive: {
    borderColor: 'rgba(241, 92, 109, 0.4)',
    backgroundColor: 'rgba(241, 92, 109, 0.14)',
  },
  badgeDestructiveText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#f15c6d',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  hintText: {
    fontSize: 12,
    color: '#8696a0',
    lineHeight: 16,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 4,
  },
  deleteBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(241, 92, 109, 0.4)',
    backgroundColor: 'rgba(241, 92, 109, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  deleteBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#f15c6d',
  },
  outlineBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: {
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
  confirmCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 16,
    gap: 10,
  },
  confirmTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#e9edef',
  },
  confirmDescription: {
    fontSize: 13,
    color: '#8696a0',
    lineHeight: 18,
  },
  confirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  confirmDeleteBtn: {
    borderRadius: 8,
    backgroundColor: '#f15c6d',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  confirmDeleteBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0b141a',
  },
})
