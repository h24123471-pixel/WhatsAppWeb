import { useCallback, useEffect, useRef } from 'react'
import { Alert, StyleSheet, Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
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

function WhatsAppSplashMark() {
  return (
    <Svg width={68} height={68} viewBox="0 0 68 68" fill="none">
      <Path
        d="M34 8C19.6406 8 8 19.6406 8 34C8 38.7959 9.29837 43.2909 11.5637 47.1445L8.35 59.65L21.225 56.5125C24.9594 58.4594 29.3344 59.5625 34 59.5625C48.3594 59.5625 60 47.9219 60 33.5625C60 19.2031 48.3594 8 34 8Z"
        stroke="#e9edef"
        strokeWidth={4.2}
        strokeLinejoin="round"
      />
      <Path
        d="M24.2 22.8C23.5 21.2 22.7 21.1 21.9 21.1C21.3 21.1 20.6 21.1 20 21.1C19.3 21.1 18.2 21.4 17.3 22.4C16.4 23.4 13.9 25.8 13.9 30.7C13.9 35.6 17.5 40.3 18 41C18.5 41.7 24.9 51.8 35 55.6C43.4 58.7 45.1 58.1 47 57.9C48.9 57.7 53.1 55.4 54 53C54.9 50.6 54.9 48.5 54.6 48.1C54.3 47.7 53.6 47.4 52.5 46.9C51.4 46.4 46.1 43.8 45.1 43.4C44.1 43 43.4 42.8 42.7 43.9C42 45 39.9 47.5 39.3 48.2C38.7 48.9 38.1 49 37 48.5C35.9 48 32.3 46.8 28.1 43C24.8 40.1 22.6 36.5 22 35.4C21.4 34.3 21.9 33.7 22.5 33.1C23 32.6 23.6 31.8 24.1 31.2C24.6 30.6 24.8 30.2 25.1 29.5C25.4 28.8 25.3 28.1 25 27.6C24.7 27.1 22.6 21.9 21.7 19.8"
        fill="#e9edef"
      />
    </Svg>
  )
}

interface LodaProps {
  onNavigate?: (route: '/chats' | '/login/qr') => void
}

export default function Loda({ onNavigate }: LodaProps) {
  const selectDevice = useDeviceStore((s) => s.selectDevice)
  const bootConnection = useConnection((s) => s.boot)
  const startedRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const runLoader = useCallback(async () => {
    if (startedRef.current) return
    startedRef.current = true

    try {
      await bootConnection()
      if (!mountedRef.current) return

      const allDevices = await fetchAllDevices()
      if (!mountedRef.current) return

      // 1. Angalia kama kuna device yoyote iliyounganishwa (logged in)
      const linkedDevice = allDevices.find((d) => isDeviceLinked(d))
      if (linkedDevice?.id) {
        const confirmed = await checkDeviceIsLoggedIn(linkedDevice.id)
        if (!mountedRef.current) return
        if (confirmed || isDeviceLinked(linkedDevice)) {
          selectDevice(linkedDevice.id)
          await delay(300)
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

      let targetDeviceId = existingCandidateId

      if (!targetDeviceId) {
        const generatedId = generateAutoDeviceId()
        const created = await devicesApi.addDevice({ device_id: generatedId })
        if (!mountedRef.current) return
        targetDeviceId = created?.id || generatedId
      }

      selectDevice(targetDeviceId)

      await delay(250)
      if (!mountedRef.current) return
      onNavigate?.('/login/qr')
    } catch (err) {
      if (!mountedRef.current) return
      const msg = toApiError(err).message
      if (!msg.toLowerCase().includes('connection changed')) {
        Alert.alert('Connection', msg)
      }
      await delay(300)
      if (!mountedRef.current) return
      onNavigate?.('/login/qr')
    }
  }, [bootConnection, onNavigate, selectDevice])

  useEffect(() => {
    void runLoader()
  }, [runLoader])

  return (
    <View style={styles.screenRoot}>
      <View style={styles.centerWrap}>
        <WhatsAppSplashMark />
      </View>

      <View style={styles.footerWrap}>
        <Text style={styles.fromLabel}>from</Text>
        <Text style={styles.brandLabel}>Apex</Text>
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
    paddingHorizontal: 24,
  },
  centerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerWrap: {
    position: 'absolute',
    bottom: 36,
    alignItems: 'center',
    gap: 1,
  },
  fromLabel: {
    fontSize: 12,
    lineHeight: 16,
    color: '#8696a0',
    fontWeight: '400',
  },
  brandLabel: {
    fontSize: 17,
    lineHeight: 22,
    color: '#e9edef',
    fontWeight: '700',
    letterSpacing: 0.2,
  },
})
