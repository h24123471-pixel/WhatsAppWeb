import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { deviceStatus, loginDevice } from '../../api/devices'
import type { LoginQr, RegistryDevice } from '../../api/types'
import { useAppInfo } from '../../hooks/use-app-info'
import { toApiError } from '../../lib/api-error'
import { extractEventFields, onWsEvent } from '../../lib/events'
import { rerootServerUrl } from '../../lib/url'
import { useConnection } from '../../stores/connection'
import { useDeviceStore } from '../../stores/device'

const STATUS_POLL_MS = 3_000

export type FeedbackHandler = (message: string, variant: 'success' | 'error') => void

function isStatusLoggedIn(status: unknown): boolean {
  if (!status || typeof status !== 'object') return false
  const rec = status as Record<string, unknown>
  return Boolean(
    rec.is_logged_in === true ||
      rec.logged_in === true ||
      rec.connected === true ||
      rec.state === 'logged_in' ||
      rec.state === 'connected',
  )
}

export function LoginQrDialog({
  device,
  onOpenChange,
  onNavigatePhonePairing,
  onLoginSuccess,
  onFeedback,
}: {
  device: RegistryDevice | null
  onOpenChange?: (open: boolean) => void
  onNavigatePhonePairing?: () => void
  onLoginSuccess?: () => void
  onFeedback?: FeedbackHandler
}) {
  const queryClient = useQueryClient()
  const baseUrl = useConnection((state: { baseUrl: any }) => state.baseUrl)
  const selectDevice = useDeviceStore((s) => s.selectDevice)
  const markDevicePaired = useDeviceStore((s) => s.markDevicePaired)
  const { data: info } = useAppInfo()
  const [qr, setQr] = useState<LoginQr | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [imgFailed, setImgFailed] = useState(false)
  const deviceId = device?.id?.trim() || null
  const succeededRef = useRef(false)

  const openPhonePairing = useCallback(() => {
    if (deviceId) {
      selectDevice(deviceId)
    }
    onNavigatePhonePairing?.()
  }, [deviceId, onNavigatePhonePairing, selectDevice])

  const succeed = useCallback(
    (statusMeta?: { jid?: string; displayName?: string }) => {
      if (succeededRef.current || !deviceId) return
      succeededRef.current = true
      selectDevice(deviceId)
      markDevicePaired(deviceId, {
        jid: statusMeta?.jid ?? device?.jid ?? undefined,
        displayName: statusMeta?.displayName ?? device?.display_name ?? undefined,
      })
      onFeedback?.('Device paired successfully', 'success')
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
      void queryClient.invalidateQueries({
        predicate: (q) => q.queryKey.includes(deviceId),
      })
      onLoginSuccess?.()
      if (onOpenChange) {
        onOpenChange(false)
      }
    },
    [device, deviceId, markDevicePaired, onFeedback, onLoginSuccess, onOpenChange, queryClient, selectDevice],
  )

  const checkAndCompleteIfLoggedIn = useCallback(
    async (id: string) => {
      try {
        const status = await deviceStatus(id)
        const rec =
          status && typeof status === 'object'
            ? (status as unknown as Record<string, unknown>)
            : null
        if (isStatusLoggedIn(status)) {
          succeed({
            jid: typeof rec?.jid === 'string' ? rec.jid : undefined,
            displayName:
              typeof rec?.display_name === 'string' ? rec.display_name : undefined,
          })
          return true
        }
      } catch {
        // ignore polling error
      }
      return false
    },
    [succeed],
  )

  const requestQr = useCallback(
    async (id: string) => {
      setError(null)
      setImgFailed(false)
      try {
        const response = await loginDevice(id)
        setQr(response)
        const rawDuration = Number(response?.qr_duration)
        const safeDuration =
          Number.isFinite(rawDuration) && rawDuration > 0 ? Math.round(rawDuration) : 30
        setSecondsLeft(Math.max(1, safeDuration))
      } catch (err) {
        const apiError = toApiError(err)
        if (apiError.code === 'ALREADY_LOGGED_IN') {
          const completed = await checkAndCompleteIfLoggedIn(id)
          if (!completed) {
            setError('This device is already logged in.')
          }
        } else {
          setError(apiError.message)
        }
      }
    },
    [checkAndCompleteIfLoggedIn],
  )

  useEffect(() => {
    if (!deviceId) return
    const activeId = deviceId
    succeededRef.current = false
    selectDevice(activeId)
    setQr(null)
    void requestQr(activeId)

    const poll = setInterval(() => {
      void checkAndCompleteIfLoggedIn(activeId)
    }, STATUS_POLL_MS)

    const offLogin = onWsEvent((event) => {
      if (event.code !== 'LOGIN_SUCCESS') return
      const parsed = extractEventFields(event.result)
      const eventDeviceId = parsed.deviceId?.trim() || null
      if (eventDeviceId && eventDeviceId !== activeId) return
      void checkAndCompleteIfLoggedIn(activeId)
    })

    return () => {
      clearInterval(poll)
      offLogin()
    }
  }, [checkAndCompleteIfLoggedIn, deviceId, requestQr, selectDevice])

  useEffect(() => {
    if (!deviceId || !qr) return
    const activeId = deviceId
    const timer = setInterval(() => {
      setSecondsLeft((seconds) => {
        if (seconds <= 1) {
          void requestQr(activeId)
          return 0
        }
        return seconds - 1
      })
    }, 1_000)
    return () => clearInterval(timer)
  }, [deviceId, qr, requestQr])

  const qrSrc = useMemo(() => {
    if (!qr?.qr_link || !baseUrl) return null
    const resolved = rerootServerUrl(String(baseUrl), String(qr.qr_link), info?.base_path ?? '')
    return /^https?:\/\//i.test(resolved) ? resolved : null
  }, [qr, baseUrl, info?.base_path])

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        {/* QR Code Area */}
        <View style={styles.qrSection}>
          <View style={styles.qrFrame}>
            {error || imgFailed ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorIcon}>!</Text>
                <Text style={styles.errorText}>
                  {error || 'Failed to load QR image.'}
                </Text>
                {deviceId ? (
                  <TouchableOpacity
                    style={styles.retryBtn}
                    onPress={() => void requestQr(deviceId)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.retryBtnText}>↻ Retry</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : qrSrc ? (
              <View style={styles.qrImageWrap}>
                <Image
                  source={{ uri: qrSrc }}
                  style={styles.qrImage}
                  resizeMode="contain"
                  onError={() => setImgFailed(true)}
                  accessibilityLabel="WhatsApp pairing QR code"
                />
                <View style={styles.centerBadge}>
                  <Text style={styles.centerBadgeText}>WA</Text>
                </View>
              </View>
            ) : (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="small" color="#25d366" />
                <Text style={styles.loadingText}>Generating QR code…</Text>
              </View>
            )}
          </View>
        </View>

        {/* Heading */}
        <Text style={styles.heading}>Scan to log in</Text>

        {!error && !imgFailed && qrSrc ? (
          <Text style={styles.timerLine}>
            {device ? `${device.display_name || device.id} · ` : ''}
            Refreshes in <Text style={styles.timerHighlight}>{secondsLeft}s</Text>
          </Text>
        ) : null}

        {/* Steps */}
        <View style={styles.stepsList}>
          <View style={styles.stepRow}>
            <View style={styles.stepCircle}>
              <Text style={styles.stepNum}>1</Text>
            </View>
            <Text style={styles.stepText}>Scan the QR code with your phone&apos;s camera</Text>
          </View>

          <View style={styles.stepRow}>
            <View style={styles.stepCircle}>
              <Text style={styles.stepNum}>2</Text>
            </View>
            <Text style={styles.stepText}>
              Tap the link to open WhatsApp{' '}
              <Text style={styles.inlineChip}>WA</Text>
            </Text>
          </View>

          <View style={styles.stepRow}>
            <View style={styles.stepCircle}>
              <Text style={styles.stepNum}>3</Text>
            </View>
            <Text style={styles.stepText}>Scan the QR code again to link to your account</Text>
          </View>
        </View>

        {/* Log in with phone number */}
        <TouchableOpacity
          style={styles.phoneLinkBtn}
          onPress={openPhonePairing}
          activeOpacity={0.75}
        >
          <Text style={styles.phoneLinkText}>Log in with phone number ›</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0b141a',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 24,
    paddingVertical: 28,
  },
  qrSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  qrFrame: {
    width: 210,
    height: 210,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrImageWrap: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrImage: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
  },
  centerBadge: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0b141a',
    borderWidth: 2,
    borderColor: '#25d366',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#25d366',
  },
  loadingBox: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
    backgroundColor: '#0b141a',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  loadingText: {
    fontSize: 12,
    color: '#8696a0',
  },
  errorBox: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(241, 92, 109, 0.45)',
    backgroundColor: '#1a1216',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  errorIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(241, 92, 109, 0.2)',
    color: '#f15c6d',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 22,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#f15c6d',
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    backgroundColor: '#25d366',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  retryBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0b141a',
  },
  heading: {
    fontSize: 22,
    fontWeight: '600',
    color: '#e9edef',
    textAlign: 'center',
    marginBottom: 6,
  },
  timerLine: {
    fontSize: 12,
    color: '#8696a0',
    textAlign: 'center',
    marginBottom: 18,
  },
  timerHighlight: {
    fontFamily: 'monospace',
    fontWeight: '700',
    color: '#25d366',
  },
  stepsList: {
    gap: 12,
    marginBottom: 22,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    fontSize: 12,
    fontWeight: '600',
    color: '#e9edef',
  },
  stepText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: '#e9edef',
  },
  inlineChip: {
    fontSize: 11,
    fontWeight: '700',
    color: '#25d366',
    backgroundColor: 'rgba(37, 211, 102, 0.14)',
  },
  phoneLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 2,
    paddingVertical: 4,
  },
  phoneLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#25d366',
    textDecorationLine: 'underline',
  },
})
