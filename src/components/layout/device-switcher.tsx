import { useEffect, useMemo, useState } from 'react'
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import type { DeviceState, RegistryDevice } from '../../api/types'
import { useDevices } from '../../hooks/use-devices'
import { useDeviceStore } from '../../stores/device'

const stateDotColors: Record<DeviceState, string> = {
  logged_in: '#25d366',
  connected: '#38bdf8',
  connecting: '#fbbf24',
  disconnected: '#6b7c85',
}

function isConnectedDevice(device: RegistryDevice): boolean {
  return device.state === 'logged_in' || device.state === 'connected'
}

export function DeviceSwitcher() {
  const { data: devices } = useDevices()
  const selectedDeviceId = useDeviceStore((state) => state.selectedDeviceId)
  const selectDevice = useDeviceStore((state) => state.selectDevice)
  const [open, setOpen] = useState(false)

  const visibleDevices = useMemo(() => {
    if (!devices?.length) return []

    const nonAutoDevices = devices.filter(
      (device) => !device.id.startsWith('dev-') || isConnectedDevice(device),
    )

    const pool = nonAutoDevices.length ? nonAutoDevices : devices

    return [...pool].sort((a, b) => Number(isConnectedDevice(b)) - Number(isConnectedDevice(a)))
  }, [devices])

  useEffect(() => {
    if (!visibleDevices.length) return

    const selectedStillVisible = visibleDevices.some((device) => device.id === selectedDeviceId)
    if (selectedStillVisible) return

    const preferred = visibleDevices.find(isConnectedDevice) ?? visibleDevices[0]
    if (preferred && preferred.id !== selectedDeviceId) {
      selectDevice(preferred.id)
    }
  }, [visibleDevices, selectedDeviceId, selectDevice])

  if (!visibleDevices.length) return null

  const selectedDevice = visibleDevices.find((device) => device.id === selectedDeviceId)
  const triggerLabel = selectedDevice
    ? selectedDevice.display_name || selectedDevice.id
    : 'Select device'

  return (
    <View>
      <TouchableOpacity
        style={[styles.trigger, open && styles.triggerOpen]}
        onPress={() => setOpen(true)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Select device"
      >
        <View style={styles.triggerLeft}>
          {selectedDevice ? (
            <View
              style={[
                styles.dot,
                { backgroundColor: stateDotColors[selectedDevice.state] },
              ]}
            />
          ) : (
            <Text style={styles.phoneGlyph}>📱</Text>
          )}
          <Text style={styles.triggerText} numberOfLines={1} ellipsizeMode="tail">
            {triggerLabel}
          </Text>
        </View>
        <Text style={styles.chevron}>▾</Text>
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Select device</Text>
            <ScrollView style={styles.listScroll}>
              {visibleDevices.map((device) => {
                const isSelected = device.id === selectedDeviceId
                const label = device.display_name || device.id
                return (
                  <TouchableOpacity
                    key={device.id}
                    style={[styles.row, isSelected && styles.rowSelected]}
                    onPress={() => {
                      selectDevice(device.id)
                      setOpen(false)
                    }}
                    activeOpacity={0.75}
                  >
                    <View style={styles.rowLeft}>
                      <View
                        style={[
                          styles.dot,
                          { backgroundColor: stateDotColors[device.state] },
                        ]}
                      />
                      <Text
                        style={[styles.rowLabel, isSelected && styles.rowLabelSelected]}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {label}
                      </Text>
                    </View>
                    {isSelected ? <Text style={styles.checkmark}>✓</Text> : null}
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  trigger: {
    height: 36,
    maxWidth: 184,
    minWidth: 124,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 10,
    gap: 6,
  },
  triggerOpen: {
    borderColor: '#25d366',
  },
  triggerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  phoneGlyph: {
    fontSize: 13,
    color: '#8696a0',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  triggerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  chevron: {
    fontSize: 11,
    color: '#8696a0',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 360,
    maxHeight: '75%',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingVertical: 12,
    gap: 6,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#e9edef',
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  listScroll: {
    maxHeight: 300,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
    gap: 10,
  },
  rowSelected: {
    backgroundColor: 'rgba(37, 211, 102, 0.14)',
  },
  rowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowLabel: {
    flex: 1,
    fontSize: 14,
    color: '#e9edef',
  },
  rowLabelSelected: {
    color: '#25d366',
    fontWeight: '600',
  },
  checkmark: {
    fontSize: 15,
    fontWeight: '700',
    color: '#25d366',
  },
})
