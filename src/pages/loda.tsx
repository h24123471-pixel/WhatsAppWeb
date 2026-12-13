import { useCallback, useEffect, useRef } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import * as devicesApi from '../api/devices'
import type { RegistryDevice } from '../api/types'
import { DpScaleView } from '../components/layout/dp-scale'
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
      <Svg width={44} height={44} viewBox="0 0 48 48" fill="none">
        <Path
          d="M24 4C12.95 4 4 12.95 4 24c0 3.53.92 6.85 2.53 9.73L4 44l10.55-2.48C17.34 43.09 20.57 44 24 44c11.05 0 20-8.95 20-20S35.05 4 24 4zm0 36.5c-3.05 0-5.91-.82-8.38-2.25l-.6-.36-6.26 1.47 1.5-6.1-.39-.62A16.43 16.43 0 0 1 7.5 24c0-9.1 7.4-16.5 16.5-16.5S40.5 14.9 40.5 24 33.1 40.5 24 40.5z"
          fill="#0b141a"
        />
        <Path
          d="M33.1 28.4c-.5-.25-2.95-1.46-3.41-1.62-.46-.17-.79-.25-1.12.25-.33.5-1.29 1.62-1.58 1.95-.29.33-.58.37-1.08.12-.5-.25-2.11-.78-4.02-2.48-1.49-1.33-2.49-2.97-2.78-3.47-.29-.5-.03-.77.22-1.02.22-.22.5-.58.75-.87.25-.29.33-.5.5-.83.17-.33.08-.62-.04-.87-.12-.25-1.12-2.7-1.54-3.7-.4-.97-.81-.84-1.12-.85h-.96c-.33 0-.87.12-1.33.62-.46.5-1.75 1.71-1.75 4.17s1.79 4.83 2.04 5.17c.25.33 3.53 5.39 8.55 7.56 1.19.52 2.13.82 2.85 1.05 1.2.38 2.29.33 3.15.2.96-.14 2.95-1.21 3.37-2.37.42-1.17.42-2.17.29-2.37-.12-.21-.46-.33-.96-.58z"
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
      <DpScaleView style={styles.scaleFrame}>
        <View style={styles.splashInner}>
          <View style={styles.centerWrap}>
            <WhatsAppSplashMark />
          </View>

          <View style={styles.footerWrap}>
            <Text style={styles.fromLabel}>from</Text>
            <Text style={styles.brandLabel}>Apex</Text>
          </View>
        </View>
      </DpScaleView>
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
    overflow: 'hidden',
  },
  scaleFrame: {
    flex: 1,
  },
  splashInner: {
    flex: 1,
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
