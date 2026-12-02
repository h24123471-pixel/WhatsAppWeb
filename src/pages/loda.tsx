import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, StyleSheet, Text, View } from 'react-native'
import * as devicesApi from '../api/devices'
import type { RegistryDevice } from '../api/types'
import { toApiError } from '../lib/api-error'
import { useConnection } from '../stores/connection'
import { useDeviceStore } from '../stores/device'

function generateAutoDeviceId(): string {
  const randomPart = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
  return `dev-${randomPart.slice(0, 12)}`
}

function isDeviceLinked(dev: unknown): boolean {
  if (!dev || typeof dev !== 'object') return false
  const record = dev as Record<string, unknown>
  return Boolean(
    record.logged_in === true ||
      record.is_logged_in === true ||
      record.connected === true ||
      record.state === 'logged_in' ||
      record.state === 'connected',
  )
}

async function fetchAllDevices(): Promise<RegistryDevice[]> {
  try {
    const raw = await devicesApi.listDevices()
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

async function checkDeviceIsLoggedIn(deviceId: string): Promise<boolean> {
  try {
    const status = await devicesApi.deviceStatus(deviceId)
    return isDeviceLinked(status)
  } catch {
    return false
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

interface LodaProps {
  onNavigate?: (route: '/chats' | '/login/qr') => void
}

export default function Loda({ onNavigate }: LodaProps) {
  const selectDevice = useDeviceStore((s) => s.selectDevice)
  const bootConnection = useConnection((s) => s.boot)
  const startedRef = useRef(false)
  const mountedRef = useRef(true)

  const [progress, setProgress] = useState(15)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const runLoader = useCallback(async () => {
    if (startedRef.current) return
    startedRef.current = true

    setProgress(20)

    try {
      await bootConnection()
      if (!mountedRef.current) return
      setProgress(45)

      const allDevices = await fetchAllDevices()
      if (!mountedRef.current) return

      // 1. Angalia kama kuna device yoyote iliyounganishwa (logged in)
      const linkedDevice = allDevices.find((d) => isDeviceLinked(d))
      if (linkedDevice?.id) {
        const confirmed = await checkDeviceIsLoggedIn(linkedDevice.id)
        if (!mountedRef.current) return
        if (confirmed || isDeviceLinked(linkedDevice)) {
          selectDevice(linkedDevice.id)
          setProgress(85)
          await delay(200)
          if (!mountedRef.current) return
          setProgress(100)
          await delay(200)
          if (!mountedRef.current) return
          onNavigate?.('/chats')
          return
        }
      }

      // 2. Hakuna device iliyo-link: tumia device iliyopo au iliyochaguliwa kwanza kabla ya kuunda mpya
      const currentSelectedId = useDeviceStore.getState().selectedDeviceId
      const existingCandidateId =
        (currentSelectedId && allDevices.some((d) => d.id === currentSelectedId)
          ? currentSelectedId
          : null) ||
        allDevices[0]?.id ||
        null

      setProgress(62)

      let targetDeviceId = existingCandidateId

      if (!targetDeviceId) {
        const generatedId = generateAutoDeviceId()
        const created = await devicesApi.addDevice({ device_id: generatedId })
        if (!mountedRef.current) return
        targetDeviceId = created?.id || generatedId
      }

      selectDevice(targetDeviceId)

      // Haijai 100% kwa sababu bado haja-pair (QR au Phone Pairing Code)
      setProgress(70)
      await delay(250)
      if (!mountedRef.current) return
      onNavigate?.('/login/qr')
    } catch (err) {
      if (!mountedRef.current) return
      const msg = toApiError(err).message
      if (!msg.toLowerCase().includes('connection changed')) {
        Alert.alert('Connection', msg)
      }
      setProgress(70)
      await delay(300)
      if (!mountedRef.current) return
      onNavigate?.('/login/qr')
    }
  }, [bootConnection, onNavigate, selectDevice])

  useEffect(() => {
    void runLoader()
  }, [runLoader])

  const clampedProgress = Math.min(100, Math.max(0, progress))

  return (
    <View style={styles.screenRoot}>
      <View style={styles.centerCard}>
        <View style={styles.logoBadge}>
          <Text style={styles.logoGlyph}>💬</Text>
        </View>

        <Text style={styles.brandLabel}>WhatsApp</Text>

        {/* Mstari wa kijani unaojaa */}
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${clampedProgress}%` }]} />
        </View>

        {/* Maelezo ya chini */}
        <View style={styles.footerRow}>
          <Text style={styles.lockGlyph}>🔒</Text>
          <Text style={styles.footerText}>from Apex</Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  centerCard: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  logoGlyph: {
    fontSize: 30,
  },
  brandLabel: {
    fontSize: 19,
    fontWeight: '500',
    color: '#e9edef',
    letterSpacing: 0.2,
    marginBottom: 24,
  },
  progressTrack: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    backgroundColor: '#202c33',
    overflow: 'hidden',
    marginBottom: 26,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: '#25d366',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lockGlyph: {
    fontSize: 12,
    color: '#8696a0',
  },
  footerText: {
    fontSize: 13,
    color: '#8696a0',
  },
})
