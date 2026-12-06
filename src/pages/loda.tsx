import { useCallback, useEffect, useRef } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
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

async function fetchAllDevices(): Promise<RegistryDevice[]> {
  try {
    const raw = await devicesApi.listDevices()
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

async function checkDeviceIsLoggedIn(deviceId: string): Promise<boolean | null> {
  try {
    const status = await devicesApi.deviceStatus(deviceId)
    return isDeviceLinked(status)
  } catch {
    // null means network/request failed, not necessarily logged out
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
          d="M15.6 14.2C16.4 13.4 17.6 13.4 18.4 14.3L21.5 18.2C22.1 19 22.1 20.1 21.5 20.9L19.8 22.9C21.5 26.1 24.1 28.7 27.3 30.4L29.3 28.7C30.1 28.1 31.2 28.1 32 28.7L35.9 31.8C36.8 32.6 36.8 33.8 36 34.6L34.3 36.3C33.1 37.5 31.3 38 29.6 37.6C24.8 36.4 20.5 33.6 17.4 29.8C14.3 26 12.6 21.4 12.4 16.5C12.3 15.6 12.7 14.8 13.4 14.3L15.6 14.2Z"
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
  const upsertDeviceMeta = useDeviceStore((s) => s.upsertDeviceMeta)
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

      // 1. Offline-first priority: if a paired session is already persisted locally,
      // enter /chats immediately even without mobile data/bando.
      if (storedPaired?.id) {
        selectDevice(storedPaired.id)

        // Verify in background without kicking offline users to QR
        void (async () => {
          const allDevices = await fetchAllDevices()
          if (!mountedRef.current) return
          if (allDevices.length > 0) {
            setNetworkOnline(true)
            const matched = allDevices.find(
              (d) => extractDeviceMeta(d).id === storedPaired.id,
            )
            if (matched) {
              const meta = extractDeviceMeta(matched)
              if (isDeviceLinked(matched)) {
                markDevicePaired(meta.id, {
                  jid: meta.jid,
                  displayName: meta.displayName,
                  phone: meta.phone,
                })
              } else {
                const statusResult = await checkDeviceIsLoggedIn(meta.id)
                if (statusResult === false) {
                  markDeviceUnpaired(meta.id)
                }
              }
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

      // 2. No local paired session yet: check remote devices when reachable
      const allDevices = await fetchAllDevices()
      if (!mountedRef.current) return

      if (allDevices.length > 0) {
        setNetworkOnline(true)
        for (const dev of allDevices) {
          const meta = extractDeviceMeta(dev)
          if (!meta.id) continue
          upsertDeviceMeta({
            id: meta.id,
            jid: meta.jid,
            displayName: meta.displayName,
            phone: meta.phone,
            isPaired: isDeviceLinked(dev),
            lastKnownLoggedIn: isDeviceLinked(dev),
          })
        }

        const linkedDevice = allDevices.find((d) => isDeviceLinked(d))
        if (linkedDevice) {
          const meta = extractDeviceMeta(linkedDevice)
          if (meta.id) {
            const confirmed = await checkDeviceIsLoggedIn(meta.id)
            if (!mountedRef.current) return
            if (confirmed !== false) {
              markDevicePaired(meta.id, {
                jid: meta.jid,
                displayName: meta.displayName,
                phone: meta.phone,
              })
              await delay(250)
              if (!mountedRef.current) return
              onNavigate?.('/chats')
              return
            }
          }
        }
      } else {
        setNetworkOnline(false)
      }

      // 3. No linked session found: reuse existing or create a fresh device id for pairing
      const currentSelectedId = useDeviceStore.getState().selectedDeviceId
      const existingCandidateId =
        (currentSelectedId &&
        allDevices.some((d) => extractDeviceMeta(d).id === currentSelectedId)
          ? currentSelectedId
          : null) ||
        (currentSelectedId ? currentSelectedId : null) ||
        (allDevices[0] ? extractDeviceMeta(allDevices[0]).id : null) ||
        null

      let targetDeviceId = existingCandidateId

      if (!targetDeviceId) {
        const generatedId = generateAutoDeviceId()
        try {
          const created = await devicesApi.addDevice({ device_id: generatedId })
          if (!mountedRef.current) return
          targetDeviceId = created?.id || generatedId
        } catch {
          targetDeviceId = generatedId
        }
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
    upsertDeviceMeta,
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
