import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { deviceStatus, loginDevice } from '@/api/devices'
import type { LoginQr, RegistryDevice } from '@/api/types'
import { useAppInfo } from '@/hooks/use-app-info'
import { toApiError } from '@/lib/api-error'
import { onWsEvent } from '@/lib/events'
import { rerootServerUrl } from '@/lib/url'
import { useConnection } from '@/stores/connection'

const STATUS_POLL_MS = 3_000

export function LoginQrDialog({
  device,
  onOpenChange,
}: {
  device: RegistryDevice | null
  onOpenChange?: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const baseUrl = useConnection((state) => state.baseUrl)
  const { data: info } = useAppInfo()
  const [qr, setQr] = useState<LoginQr | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const deviceId = device?.id ?? null
  const succeededRef = useRef(false)

  const openPhonePairing = useCallback(() => {
    navigate('/login/code')
  }, [navigate])

  const succeed = useCallback(() => {
    if (succeededRef.current) return
    succeededRef.current = true
    toast.success('Device paired successfully')
    void queryClient.invalidateQueries({ queryKey: ['devices'] })
    navigate('/account', { replace: true })
    if (onOpenChange) {
      onOpenChange(false)
    }
  }, [queryClient, navigate, onOpenChange])

  const requestQr = useCallback(async (id: string) => {
    setError(null)
    try {
      const response = await loginDevice(id)
      setQr(response)
      setSecondsLeft(Math.max(1, Math.round(response.qr_duration)))
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.code === 'ALREADY_LOGGED_IN') {
        setError('This device is already logged in.')
      } else {
        setError(apiError.message)
      }
    }
  }, [])

  useEffect(() => {
    if (!deviceId) return
    succeededRef.current = false
    setQr(null)
    void requestQr(deviceId)

    const poll = window.setInterval(() => {
      void deviceStatus(deviceId)
        .then((status) => {
          if (status.is_logged_in) succeed()
        })
        .catch(() => undefined)
    }, STATUS_POLL_MS)

    const offLogin = onWsEvent((event) => {
      if (event.code !== 'LOGIN_SUCCESS') return
      void deviceStatus(deviceId)
        .then((status) => {
          if (status.is_logged_in) succeed()
        })
        .catch(() => undefined)
    })

    return () => {
      window.clearInterval(poll)
      offLogin()
    }
  }, [deviceId, requestQr, succeed])

  useEffect(() => {
    if (!deviceId || !qr) return
    const timer = window.setInterval(() => {
      setSecondsLeft((seconds) => {
        if (seconds <= 1) {
          void requestQr(deviceId)
          return 0
        }
        return seconds - 1
      })
    }, 1_000)
    return () => window.clearInterval(timer)
  }, [deviceId, qr, requestQr])

  const qrSrc = useMemo(() => {
    if (!qr || !baseUrl) return null
    return rerootServerUrl(baseUrl, qr.qr_link, info?.base_path ?? '')
  }, [qr, baseUrl, info?.base_path])

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] w-full items-center justify-center bg-[#fcf5eb] px-4 py-8">
      <div className="w-full max-w-[420px] rounded-[24px] border border-[#d9dee2] bg-white p-7 text-[#111b21] shadow-[0_2px_10px_rgba(11,20,26,0.06)] sm:px-8 sm:py-9">
        {/* QR Code Area */}
        <div className="mb-6 flex justify-center">
          <div className="relative flex size-[210px] items-center justify-center bg-white p-2">
            {error ? (
              <div className="flex size-full flex-col items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 text-center">
                <AlertCircle className="size-5 text-red-600" />
                <p className="text-xs font-medium text-red-700">{error}</p>
                {deviceId && (
                  <button
                    type="button"
                    onClick={() => void requestQr(deviceId)}
                    className="mt-1 inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#008069] px-3 py-1 text-xs font-medium text-white hover:bg-[#017561]"
                  >
                    <RefreshCw className="size-3" />
                    Retry
                  </button>
                )}
              </div>
            ) : qrSrc ? (
              <>
                <img
                  src={qrSrc}
                  alt="WhatsApp pairing QR code"
                  className="size-full rounded-md object-contain"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute flex size-8 items-center justify-center rounded-full bg-white p-0.5"
                >
                  <svg viewBox="0 0 32 32" className="size-full">
                    <path
                      fill="#111b21"
                      d="M16 3C8.82 3 3 8.82 3 16c0 2.54.73 4.91 1.99 6.91L3.67 27.7l4.94-1.3A12.93 12.93 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3zm6.63 18.25c-.28.79-1.63 1.51-2.24 1.6-.57.09-1.29.13-2.09-.13-.48-.15-1.1-.36-1.89-.7-3.33-1.44-5.5-4.8-5.67-5.02-.17-.22-1.36-1.81-1.36-3.45 0-1.64.86-2.45 1.16-2.78.31-.33.67-.41.9-.41.22 0 .45 0 .65.01.21.01.49-.08.77.59.28.67.96 2.34 1.04 2.51.09.17.14.37.03.59-.11.22-.17.36-.34.56-.17.2-.36.44-.51.59-.17.17-.35.35-.15.69.2.34.89 1.47 1.91 2.38 1.31 1.17 2.42 1.53 2.76 1.7.34.17.54.14.74-.09.2-.22.85-.99 1.08-1.33.22-.34.45-.28.76-.17.31.11 1.98.93 2.32 1.1.34.17.56.25.64.39.09.14.09.81-.19 1.6z"
                    />
                  </svg>
                </div>
              </>
            ) : (
              <div className="flex size-full flex-col items-center justify-center gap-2 rounded-xl border border-[#e9edef] bg-[#f8f9fa]">
                <Loader2 className="size-6 animate-spin text-[#008069]" />
                <span className="text-xs text-[#54656f]">Generating QR code…</span>
              </div>
            )}
          </div>
        </div>

        {/* Heading */}
        <h2 className="mb-1.5 text-center text-[24px] font-normal tracking-[-0.2px] text-[#111b21]">
          Scan to log in
        </h2>

        {!error && qrSrc && (
          <p className="mb-5 text-center text-xs text-[#54656f]">
            {device ? `${device.display_name || device.id} · ` : ''}
            Refreshes in{' '}
            <strong className="font-mono font-semibold text-[#008069]">
              {secondsLeft}s
            </strong>
          </p>
        )}

        {/* Steps */}
        <ol className="mb-6 list-none">
          <li className="relative flex items-center gap-3.5 py-[7px] text-[14.5px] leading-[1.4] text-[#111b21] after:absolute after:top-[31px] after:left-[11px] after:h-4 after:w-[1px] after:bg-[#cbd2d9]">
            <span className="z-10 flex size-[23px] shrink-0 items-center justify-center rounded-full border border-[#aebac1] bg-white text-[12px] font-medium text-[#3b4a54]">
              1
            </span>
            <span>Scan the QR code with your phone&apos;s camera</span>
          </li>

          <li className="relative flex items-center gap-3.5 py-[7px] text-[14.5px] leading-[1.4] text-[#111b21] after:absolute after:top-[31px] after:left-[11px] after:h-4 after:w-[1px] after:bg-[#cbd2d9]">
            <span className="z-10 flex size-[23px] shrink-0 items-center justify-center rounded-full border border-[#aebac1] bg-white text-[12px] font-medium text-[#3b4a54]">
              2
            </span>
            <span>
              Tap the link to open WhatsApp
              <span
                aria-hidden="true"
                className="ml-1 inline-flex size-[18px] items-center justify-center rounded-[4px] bg-[#25d366] align-[-3px]"
              >
                <svg viewBox="0 0 24 24" className="size-3">
                  <path
                    fill="#ffffff"
                    d="M12 3a9 9 0 0 0-7.75 13.54L3 21l4.6-1.21A9 9 0 1 0 12 3zm4.58 12.64c-.19.54-1.12 1.03-1.54 1.1-.4.06-.9.09-1.45-.09-.33-.11-.76-.25-1.3-.49-2.29-.99-3.79-3.3-3.9-3.45-.12-.15-.94-1.25-.94-2.38 0-1.13.59-1.69.8-1.92.21-.23.46-.28.62-.28h.45c.15 0 .34-.05.53.41.19.46.66 1.61.72 1.73.06.12.1.25.02.41-.08.15-.12.25-.23.38-.12.14-.25.31-.35.41-.12.12-.24.24-.1.48.14.23.61 1.01 1.31 1.64.9.8 1.67 1.05 1.9 1.17.23.12.37.1.51-.06.14-.15.59-.68.74-.92.15-.23.31-.19.52-.12.21.08 1.36.64 1.6.76.23.12.39.17.44.27.06.1.06.56-.13 1.1z"
                  />
                </svg>
              </span>
            </span>
          </li>

          <li className="relative flex items-center gap-3.5 py-[7px] text-[14.5px] leading-[1.4] text-[#111b21]">
            <span className="z-10 flex size-[23px] shrink-0 items-center justify-center rounded-full border border-[#aebac1] bg-white text-[12px] font-medium text-[#3b4a54]">
              3
            </span>
            <span>Scan the QR code again to link to your account</span>
          </li>
        </ol>

        {/* Log in with phone number */}
        <div className="pl-0.5">
          <button
            type="button"
            onClick={openPhonePairing}
            className="inline-flex cursor-pointer items-center gap-1.5 text-[14.5px] font-medium text-[#008069] underline underline-offset-[3px]"
          >
            <span>Log in with phone number</span>
            <span aria-hidden="true">&gt;</span>
          </button>
        </div>
      </div>
    </div>
  )
}
