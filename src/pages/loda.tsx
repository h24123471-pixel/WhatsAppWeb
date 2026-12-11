import { useCallback, useEffect, useRef } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import * as devicesApi from '../api/devices'
import type { RegistryDevice } from '../api/types'
import { useConnection } from '../stores/connection'
import { hasStoredPairedSession, useDeviceStore } from '../stores/device'

function generateAutoDeviceId(): string {
  const randomPart = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
  return `dev-${randomPart.slice(0, 12)}`
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function isDeviceLinked(dev: unknown): boolean {
  const record = asRecord(dev)
  if (!record) return false
  return Boolean(
    record.logged_in === true ||
      record.is_logged_in === true ||
      record.connected === true ||
      record.state === 'logged_in' ||
      record.state === 'connected',
  )
}

function extractDeviceMeta(dev: RegistryDevice) {
  const record = asRecord(dev)
  const id = String(record?.id ?? record?.device_id ?? '').trim()
  const jid = typeof record?.jid === 'string' ? record.jid : undefined
  const displayName =
    typeof record?.name === 'string'
      ? record.name
      : typeof record?.display_name === 'string'
        ? record.display_name
        : typeof record?.push_name === 'string'
          ? record.push_name
          : undefined
  const phone = typeof record?.phone === 'string' ? record.phone : undefined
  return { id, jid, displayName, phone }
}

async function checkDeviceIsLoggedIn(deviceId: string): Promise<boolean | null> {
  try {
    const status = await devicesApi.deviceStatus(deviceId)
    return isDeviceLinked(status)
  } catch {
    return null
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

async function waitForStoreHydration(): Promise<void> {
  const maxWaitMs = 1500
  const start = Date.now()
  while (Date.now() - start < maxWaitMs) {
    const connReady = useConnection.getState().hasHydrated
    const devReady = useDeviceStore.getState().hasHydrated
    if (connReady && devReady) return
    await delay(40)
  }
}

function WhatsAppSplashMark() {
  return (
    <View style={styles.markBadge}>
      <Svg width={72} height={72} viewBox="0 0 72 72" fill="none">
        <Circle cx={36} cy={36} r={35} fill="#25d366" />
        {/* Bubble kuu ya WhatsApp yenye mkia chini kushoto */}
        <Path
          d="M36.3 15C24.7 15 15.3 24.4 15.3 36C15.3 39.7 16.3 43.3 18.1 46.5L15 57.8L26.6 54.8C29.6 56.4 32.9 57.2 36.3 57.2C47.9 57.2 57.3 47.8 57.3 36.2C57.3 24.5 47.9 15 36.3 15ZM36.3 53.7C33.3 53.7 30.4 52.9 27.8 51.4L27.2 51L20.3 52.8L22.1 6.1L22.1 46.1L21.7 45.5C20.1 42.7 19.2 39.4 19.2 36.1C19.2 26.6 26.9 18.9 36.4 18.9C41 18.9 45.3 20.7 48.5 23.9C51.7 27.1 53.5 31.4 53.5 36C53.5 45.9 45.8 53.7 36.3 53.7Z"
          fill="#0b141a"
        />
        {/* Alama ya simu ndani ya bubble */}
        <Path
          d="M46.6 40.8C46.1 40.5 43.4 39.2 42.9 39C42.4 38.8 42 38.7 41.7 39.2C41.3 39.7 40.2 41 39.9 41.4C39.6 41.8 39.2 41.8 38.7 41.6C38.2 41.3 36.5 40.8 34.5 39C32.9 37.6 31.9 35.8 31.6 35.3C31.3 34.8 31.6 34.5 31.8 34.3C32 34.1 32.3 33.7 32.6 33.4C32.8 33.1 32.9 32.9 33.1 32.5C33.3 32.2 33.2 31.9 33.1 31.6C32.9 31.3 31.9 28.8 31.5 27.8C31.1 26.8 30.6 26.9 30.3 26.9H29.1C28.7 26.9 28 27.1 27.5 27.6C27 28.1 25.5 29.5 25.5 32.3C25.5 35.1 27.5 37.8 27.8 38.2C28.1 38.6 31.8 44.3 37.5 46.7C38.9 47.3 39.9 47.7 40.7 47.9C42.1 48.3 43.3 48.3 44.3 48.1C45.4 47.9 47.6 46.7 48.1 45.4C48.6 44.1 48.6 43 48.4 42.7C48.2 42.4 47.1 41.1 46.6 40.8Z"
          fill="#0b141a"
        />
      </Svg>
    </View>
  )
}

interface LodaProps {
  onNavigate?: (route: '/chats' | '/login/qr') => void
}

export default function Loda({ onNavigate }: LodaProps) {
  const selectDevice = useDeviceStore((s) => s.selectDevice)
  const markDevicePaired = useDeviceStore((s) => s.markDevicePaired)
  const markDeviceUnpaired = useDeviceStore((s) => s.markDeviceUnpaired)
  const bootConnection = useConnection((s) => s.boot)
  const setNetworkOnline = useConnection((s) => s.setNetworkOnline)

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
      await waitForStoreHydration()
      if (!mountedRef.current) return

      await bootConnection()
      if (!mountedRef.current) return

      const deviceState = useDeviceStore.getState()
      const storedPaired = hasStoredPairedSession(
        deviceState.pairedDevices,
        deviceState.selectedDeviceId,
      )

      // 1. Kama simu HII tayari ilishaunganisha akaunti yake awali, ingia /chats moja kwa moja
      if (storedPaired?.id) {
        selectDevice(storedPaired.id)

        // Hakiki hali ya kifaa chake pekee (SIYO kuvuta vifaa vyote vya seva)
        void (async () => {
          const statusResult = await checkDeviceIsLoggedIn(storedPaired.id)
          if (!mountedRef.current) return
          if (statusResult !== null) {
            setNetworkOnline(true)
            if (statusResult === true) {
              markDevicePaired(storedPaired.id)
            } else {
              markDeviceUnpaired(storedPaired.id)
            }
          } else {
            setNetworkOnline(false)
          }
        })()

        await delay(250)
        if (!mountedRef.current) return
        onNavigate?.('/chats')
        return
      }

      // 2. Kama simu HII ni mpya (haijawahi ku-link):
      // Tumia ID iliyowahi kutengenezwa kwenye simu hii pekee, AU tengeneza mpya kabisa.
      // USIVUTE vifaa kutoka kwenye seva!
      let targetDeviceId = deviceState.selectedDeviceId?.trim() || null
      if (!targetDeviceId) {
        targetDeviceId = generateAutoDeviceId()
      }

      try {
        const created = await devicesApi.addDevice({ device_id: targetDeviceId })
        if (!mountedRef.current) return
        setNetworkOnline(true)
        if (created) {
          const meta = extractDeviceMeta(created)
          if (meta.id) targetDeviceId = meta.id
        }
      } catch {
        // Kama tayari ilishasajiliwa kwenye seva kwa ID hii au mtandao uko chini, endelea nayo
      }

      selectDevice(targetDeviceId)
      await delay(250)
      if (!mountedRef.current) return
      onNavigate?.('/login/qr')
    } catch {
      if (!mountedRef.current) return
      const fallbackDeviceId =
        useDeviceStore.getState().selectedDeviceId || generateAutoDeviceId()
      selectDevice(fallbackDeviceId)
      await delay(250)
      if (!mountedRef.current) return
      onNavigate?.('/login/qr')
    }
  }, [
    bootConnection,
    markDevicePaired,
    markDeviceUnpaired,
    onNavigate,
    selectDevice,
    setNetworkOnline,
  ])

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
  markBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#25d366',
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
