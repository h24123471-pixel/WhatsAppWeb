import { useState } from 'react'
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { logoutDevice, reconnectDevice, removeDevice } from '../../api/devices'
import type { RegistryDevice } from '../../api/types'
import { DeviceChatwootDialog } from './device-chatwoot-dialog'
import { StateBadge } from './state-badge'
import { DeviceWebhookDialog } from './device-webhook-dialog'
import { useAppInfo } from '../../hooks/use-app-info'
import { useDeviceAvatar } from '../../hooks/use-device-avatar'
import { toApiError } from '../../lib/api-error'
import { formatDate } from '../../lib/format'
import { useDeviceStore } from '../../stores/device'

export type FeedbackHandler = (message: string, variant: 'success' | 'error') => void

export function DeviceCard({
  device,
  onLoginQr,
  onLoginCode,
  onFeedback,
}: {
  device: RegistryDevice
  onLoginQr: (device: RegistryDevice) => void
  onLoginCode: (device: RegistryDevice) => void
  onFeedback?: FeedbackHandler
}) {
  const queryClient = useQueryClient()
  const selectedDeviceId = useDeviceStore((state) => state.selectedDeviceId)
  const selectDevice = useDeviceStore((state) => state.selectDevice)
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [webhookOpen, setWebhookOpen] = useState(false)
  const [chatwootOpen, setChatwootOpen] = useState(false)

  // The server registers the Chatwoot config routes only when CHATWOOT_ENABLED is on.
  const chatwootEnabled = useAppInfo().data?.chatwoot_enabled ?? false
  const selected = selectedDeviceId === device.id
  const avatar = useDeviceAvatar(device)

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['devices'] })

  const logout = useMutation({
    mutationFn: () => logoutDevice(device.id),
    onSuccess: () => {
      onFeedback?.(`Logout requested for ${device.id}`, 'success')
      void invalidate()
    },
    onError: (error) => onFeedback?.(toApiError(error).message, 'error'),
  })

  const reconnect = useMutation({
    mutationFn: () => reconnectDevice(device.id),
    onSuccess: () => {
      onFeedback?.(`Reconnect requested for ${device.id}`, 'success')
      void invalidate()
    },
    onError: (error) => onFeedback?.(toApiError(error).message, 'error'),
  })

  const remove = useMutation({
    mutationFn: () => removeDevice(device.id),
    onSuccess: () => {
      setConfirmDelete(false)
      onFeedback?.(`Device ${device.id} removed`, 'success')
      if (selected) selectDevice(null)
      void invalidate()
    },
    onError: (error) => onFeedback?.(toApiError(error).message, 'error'),
  })

  const closeMenuAndRun = (action: () => void) => {
    setMenuOpen(false)
    action()
  }

  return (
    <View style={[styles.card, selected && styles.cardSelected]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.avatar}>
            {avatar.data?.url ? (
              <Image
                source={{ uri: avatar.data.url }}
                accessibilityLabel={device.display_name || device.id}
                style={styles.avatarImage}
                resizeMode="cover"
              />
            ) : (
              <Text style={styles.avatarFallbackText}>
                {(device.display_name || device.id).slice(0, 1).toUpperCase()}
              </Text>
            )}
          </View>
          <View style={styles.titleBlock}>
            <Text style={styles.titleText} numberOfLines={1} ellipsizeMode="tail">
              {device.display_name || device.id}
            </Text>
            <Text style={styles.subtitleText} numberOfLines={1} ellipsizeMode="tail">
              {device.jid || device.phone_number || 'not paired yet'}
            </Text>
          </View>
        </View>
        <StateBadge state={device.state} />
      </View>

      <View style={styles.metaBlock}>
        <Text style={styles.metaText} numberOfLines={1} ellipsizeMode="tail">
          ID: {device.id}
        </Text>
        <Text style={styles.metaText}>Created {formatDate(device.created_at)}</Text>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.selectBtn,
            selected ? styles.selectBtnSelected : styles.selectBtnOutline,
          ]}
          onPress={() => selectDevice(device.id)}
          disabled={selected}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.selectBtnText,
              selected ? styles.selectBtnTextSelected : styles.selectBtnTextOutline,
            ]}
          >
            {selected ? 'Selected' : 'Use this device'}
          </Text>
        </TouchableOpacity>

        <View style={styles.rightActions}>
          {device.state !== 'logged_in' ? (
            <TouchableOpacity
              style={styles.pairBtn}
              onPress={() => onLoginQr(device)}
              activeOpacity={0.8}
            >
              <Text style={styles.pairBtnText}>QR Pair</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={styles.moreBtn}
            accessibilityLabel="Device actions"
            onPress={() => setMenuOpen(true)}
            activeOpacity={0.75}
          >
            <Text style={styles.moreBtnText}>⋮</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setMenuOpen(false)}>
          <Pressable style={styles.menuCard} onPress={() => {}}>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => closeMenuAndRun(() => onLoginQr(device))}
              activeOpacity={0.75}
            >
              <Text style={styles.menuText}>Login with QR</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => closeMenuAndRun(() => onLoginCode(device))}
              activeOpacity={0.75}
            >
              <Text style={styles.menuText}>Login with code</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => closeMenuAndRun(() => reconnect.mutate())}
              activeOpacity={0.75}
            >
              <Text style={styles.menuText}>Reconnect</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => closeMenuAndRun(() => logout.mutate())}
              activeOpacity={0.75}
            >
              <Text style={styles.menuText}>Logout</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => closeMenuAndRun(() => setWebhookOpen(true))}
              activeOpacity={0.75}
            >
              <Text style={styles.menuText}>Webhook</Text>
            </TouchableOpacity>

            {chatwootEnabled ? (
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => closeMenuAndRun(() => setChatwootOpen(true))}
                activeOpacity={0.75}
              >
                <Text style={styles.menuText}>Chatwoot</Text>
              </TouchableOpacity>
            ) : null}

            <View style={styles.menuSeparator} />

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => closeMenuAndRun(() => setConfirmDelete(true))}
              activeOpacity={0.75}
            >
              <Text style={styles.menuDangerText}>Delete</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      <DeviceWebhookDialog
        device={device}
        open={webhookOpen}
        onOpenChange={setWebhookOpen}
        onFeedback={onFeedback}
      />

      {chatwootEnabled ? (
        <DeviceChatwootDialog
          device={device}
          open={chatwootOpen}
          onOpenChange={setChatwootOpen}
          onFeedback={onFeedback}
        />
      ) : null}

      <Modal
        visible={confirmDelete}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmDelete(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setConfirmDelete(false)}>
          <Pressable style={styles.confirmCard} onPress={() => {}}>
            <Text style={styles.confirmTitle}>Delete device {device.id}?</Text>
            <Text style={styles.confirmDescription}>
              This removes the device slot and its WhatsApp session from the server. The action
              cannot be undone.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                disabled={remove.isPending}
                onPress={() => setConfirmDelete(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmDeleteBtn, remove.isPending && styles.btnDisabled]}
                disabled={remove.isPending}
                onPress={() => remove.mutate()}
                activeOpacity={0.8}
              >
                {remove.isPending ? (
                  <ActivityIndicator size="small" color="#0b141a" />
                ) : (
                  <Text style={styles.confirmDeleteBtnText}>Delete</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 14,
    gap: 12,
  },
  cardSelected: {
    borderColor: '#25d366',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#2a3942',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarFallbackText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#25d366',
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  titleText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#e9edef',
  },
  subtitleText: {
    fontSize: 12,
    color: '#8696a0',
  },
  metaBlock: {
    gap: 2,
  },
  metaText: {
    fontSize: 12,
    color: '#8696a0',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 4,
  },
  selectBtn: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  selectBtnOutline: {
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
  },
  selectBtnSelected: {
    borderColor: 'rgba(37, 211, 102, 0.35)',
    backgroundColor: 'rgba(37, 211, 102, 0.14)',
  },
  selectBtnText: {
    fontSize: 13,
    fontWeight: '500',
  },
  selectBtnTextOutline: {
    color: '#e9edef',
  },
  selectBtnTextSelected: {
    color: '#25d366',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pairBtn: {
    borderRadius: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pairBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0b141a',
  },
  moreBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreBtnText: {
    fontSize: 18,
    lineHeight: 20,
    color: '#aebac1',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.78)',
    justifyContent: 'center',
    padding: 16,
  },
  menuCard: {
    alignSelf: 'flex-end',
    width: 210,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingVertical: 6,
  },
  menuItem: {
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  menuText: {
    fontSize: 14,
    color: '#e9edef',
  },
  menuDangerText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#f15c6d',
  },
  menuSeparator: {
    height: 1,
    backgroundColor: '#222e35',
    marginVertical: 4,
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
  confirmDeleteBtn: {
    borderRadius: 8,
    backgroundColor: '#f15c6d',
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmDeleteBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0b141a',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})
